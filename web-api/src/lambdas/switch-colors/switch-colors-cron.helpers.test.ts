import { generateKeyPairSync } from 'node:crypto';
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
    .mockResolvedValue(
      JSON.stringify({ clientId: 'client-id', privateKey: 'private-key' }),
    );
  const createInstallationToken = jest
    .fn()
    .mockResolvedValue('installation-token');
  const sharedOptions = {
    createInstallationToken,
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
    expect(createInstallationToken).toHaveBeenCalledWith({
      clientId: 'client-id',
      privateKey: 'private-key',
      repository: 'ustaxcourt/ef-cms',
    });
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
    ).rejects.toThrow('GitHub App credentials secret is not valid JSON');

    for (const secretValue of [
      JSON.stringify(null),
      JSON.stringify('not-an-object'),
      JSON.stringify({}),
      JSON.stringify({ clientId: '', privateKey: 'private-key' }),
      JSON.stringify({ clientId: 'client-id', privateKey: '' }),
    ]) {
      await expect(
        dispatchReadyProductionCandidate({
          ...sharedOptions,
          candidateValue: JSON.stringify(candidate),
          getSecretValue: jest.fn().mockResolvedValue(secretValue),
        }),
      ).rejects.toThrow(
        'GitHub App credentials secret must contain a client ID and private key',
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

  it('creates a fresh installation token for a candidate started over 30 hours earlier', async () => {
    const fetchFunction = jest.fn().mockResolvedValue(fetchResponse(204));

    await expect(
      dispatchReadyProductionCandidate({
        ...sharedOptions,
        candidateValue: JSON.stringify({
          ...candidate,
          startedAt: '2026-03-06T17:00:00-05:00',
        }),
        fetchFunction,
      }),
    ).resolves.toEqual({
      status: 'dispatched',
      workflowRunId: '12345',
    });

    expect(createInstallationToken).toHaveBeenCalledTimes(1);
    expect(fetchFunction).toHaveBeenCalledTimes(1);
  });

  it('creates the installation token with the default token generator', async () => {
    const privateKey = generateKeyPairSync('rsa', { modulusLength: 2048 })
      .privateKey.export({ format: 'pem', type: 'pkcs8' })
      .toString();
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 123 })))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: 'installation-token' }), {
          status: 201,
        }),
      );
    const dispatchFetch = jest.fn().mockResolvedValue(fetchResponse(204));
    const getSecretValueWithPrivateKey = jest
      .fn()
      .mockResolvedValue(JSON.stringify({ clientId: 'client-id', privateKey }));

    try {
      await expect(
        dispatchReadyProductionCandidate({
          ...sharedOptions,
          candidateValue: JSON.stringify(candidate),
          createInstallationToken: undefined,
          fetchFunction: dispatchFetch,
          getSecretValue: getSecretValueWithPrivateKey,
        }),
      ).resolves.toEqual({
        status: 'dispatched',
        workflowRunId: '12345',
      });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(dispatchFetch).toHaveBeenCalledTimes(1);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
