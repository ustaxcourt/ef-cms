import { DateTime } from 'luxon';
import { dispatchReadyProductionCandidate } from './switch-colors-cron.helpers';

const candidate = {
  status: 'ready',
  workflowRunId: '12345',
  commitSha: 'a'.repeat(40),
  environment: 'prod',
  deployingColor: 'green',
  startedAt: '2026-03-07T23:00:00-05:00',
};

const fetchResponse = (status: number): Response =>
  new Response(null, { status });

describe('switch-colors-cron.helpers', () => {
  const nowBeforeBoundary = DateTime.fromISO('2026-03-08T04:59:00Z', {
    zone: 'utc',
  });
  const nowAtBoundary = DateTime.fromISO('2026-03-08T05:00:00Z', {
    zone: 'utc',
  });
  const getSecretValue = jest
    .fn()
    .mockResolvedValue(JSON.stringify({ token: 'dispatch-token' }));
  const sharedOptions = {
    getSecretValue,
    now: nowAtBoundary,
    repository: 'ustaxcourt/ef-cms',
    secretId: 'github-actions-dispatch',
    workflowFileName: 'switch-colors-and-cleanup.yml',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not dispatch when there is no candidate or the candidate is not ready', async () => {
    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: undefined,
        now: undefined,
      }),
    ).resolves.toEqual({ status: 'no-candidate' });

    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: JSON.stringify({ ...candidate, status: 'deploying' }),
      }),
    ).resolves.toEqual({
      status: 'not-ready',
      workflowRunId: '12345',
    });

    expect(getSecretValue).not.toHaveBeenCalled();
  });

  it('waits before Sunday midnight Eastern', async () => {
    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: JSON.stringify(candidate),
        fetchFunction: jest.fn(),
        now: nowBeforeBoundary,
      }),
    ).resolves.toEqual({
      status: 'waiting',
      workflowRunId: '12345',
    });

    expect(getSecretValue).not.toHaveBeenCalled();
  });

  it('dispatches the ready candidate at the DST-aware Sunday boundary', async () => {
    const fetchFunction = jest.fn().mockResolvedValue(fetchResponse(204));

    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: JSON.stringify(candidate),
        fetchFunction,
      }),
    ).resolves.toEqual({
      status: 'dispatched',
      workflowRunId: '12345',
    });

    expect(getSecretValue).toHaveBeenCalledWith('github-actions-dispatch');
    expect(fetchFunction).toHaveBeenCalledWith(
      'https://api.github.com/repos/ustaxcourt/ef-cms/actions/workflows/switch-colors-and-cleanup.yml/dispatches',
      expect.objectContaining({
        body: JSON.stringify({
          ref: 'prod',
          inputs: {
            deployment_run_id: '12345',
            override_time_window: 'false',
          },
        }),
      }),
    );
  });

  it('fails explicitly for malformed candidates, secrets, and dispatch errors', async () => {
    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: '{',
      }),
    ).rejects.toThrow('Production deployment candidate is not valid JSON');

    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: JSON.stringify(candidate),
        getSecretValue: jest.fn().mockResolvedValue('not-json'),
      }),
    ).rejects.toThrow('GitHub Actions dispatch secret is not valid JSON');

    for (const secretValue of [
      JSON.stringify(null),
      JSON.stringify('not-an-object'),
      JSON.stringify({}),
      JSON.stringify({ token: '' }),
      JSON.stringify({ token: 123 }),
    ]) {
      await expect(
        dispatchReadyProductionCandidate({
          ...sharedOptions,
          candidateValue: JSON.stringify(candidate),
          getSecretValue: jest.fn().mockResolvedValue(secretValue),
        }),
      ).rejects.toThrow(
        'GitHub Actions dispatch secret must contain a non-empty token',
      );
    }

    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: JSON.stringify(candidate),
        fetchFunction: jest.fn().mockResolvedValue(fetchResponse(403)),
      }),
    ).rejects.toThrow(
      'GitHub production switch dispatch failed (403) for build 12345',
    );
  });
});
