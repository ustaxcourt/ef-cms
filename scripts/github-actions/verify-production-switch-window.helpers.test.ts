import fs from 'node:fs';
import { DateTime } from 'luxon';
import {
  formatProductionSwitchWindowSummary,
  verifyProductionSwitchWindow,
  verifyProductionSwitchWindowAndWriteSummary,
} from './verify-production-switch-window.helpers';

describe('verify-production-switch-window.helpers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const fetchWorkflowRun = (runStartedAt: string): typeof fetch =>
    jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ run_started_at: runStartedAt }), {
        status: 200,
      }),
    );

  it('allows the color switch at or after the next Sunday ET midnight', async () => {
    const fetchFunction = fetchWorkflowRun('2026-03-07T23:00:00.000Z');
    const result = await verifyProductionSwitchWindow({
      fetchFunction,
      now: DateTime.fromISO('2026-03-08T05:00:00.000Z', { zone: 'utc' }),
      repository: 'ustaxcourt/ef-cms',
      token: 'actions-token',
      workflowRunId: '123',
    });

    expect(result).toEqual({
      currentTimeEastern: '2026-03-08T00:00:00.000-05:00',
      targetMidnightEastern: '2026-03-08T00:00:00.000-05:00',
    });
  });

  it('uses the default fetch function and current time when omitted', async () => {
    const fetchFunction = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({ run_started_at: '2000-01-02T00:00:00.000Z' }),
          { status: 200 },
        ),
      );

    await expect(
      verifyProductionSwitchWindow({
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowRunId: '123',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        currentTimeEastern: expect.any(String),
        targetMidnightEastern: '2000-01-02T00:00:00.000-05:00',
      }),
    );

    expect(fetchFunction).toHaveBeenCalledWith(
      'https://api.github.com/repos/ustaxcourt/ef-cms/actions/runs/123',
      expect.any(Object),
    );
  });

  it('blocks an early approval and reports the target midnight', async () => {
    await expect(
      verifyProductionSwitchWindow({
        fetchFunction: fetchWorkflowRun('2026-03-07T23:00:00.000Z'),
        now: DateTime.fromISO('2026-03-08T04:59:00.000Z', { zone: 'utc' }),
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowRunId: '123',
      }),
    ).rejects.toThrow(
      'Production color switch is blocked until 2026-03-08T00:00:00.000-05:00 America/New_York',
    );
  });

  it('fails explicitly for missing credentials, API failures, and malformed responses', async () => {
    const fetchFunction = jest
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }));

    await expect(
      verifyProductionSwitchWindow({
        fetchFunction,
        repository: 'ustaxcourt/ef-cms',
        token: '',
        workflowRunId: '123',
      }),
    ).rejects.toThrow('A GitHub token is required to verify the switch window');

    await expect(
      verifyProductionSwitchWindow({
        fetchFunction,
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowRunId: '123',
      }),
    ).rejects.toThrow('Unable to retrieve workflow start time (500)');

    await expect(
      verifyProductionSwitchWindow({
        fetchFunction: jest
          .fn()
          .mockResolvedValue(new Response(JSON.stringify({}), { status: 200 })),
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowRunId: '123',
      }),
    ).rejects.toThrow('GitHub did not return the workflow run start time');
  });

  it('fails if the current time cannot be formatted', async () => {
    await expect(
      verifyProductionSwitchWindow({
        fetchFunction: fetchWorkflowRun('2026-03-07T23:00:00.000Z'),
        now: DateTime.invalid('invalid test time'),
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowRunId: '123',
      }),
    ).rejects.toThrow('Unable to format the production switch window');
  });

  it('formats the production switch window summary', () => {
    expect(
      formatProductionSwitchWindowSummary({
        currentTimeEastern: '2026-03-08T00:00:00.000-05:00',
        targetMidnightEastern: '2026-03-08T00:00:00.000-05:00',
      }),
    ).toBe(
      [
        '### Production color-switch time gate',
        '',
        'Workflow start target: 2026-03-08T00:00:00.000-05:00 America/New_York',
        'Approval time: 2026-03-08T00:00:00.000-05:00 America/New_York',
        '',
      ].join('\n'),
    );
  });

  it('verifies the switch window and appends the summary', async () => {
    const appendFileSync = jest
      .spyOn(fs, 'appendFileSync')
      .mockImplementation(() => {});

    await verifyProductionSwitchWindowAndWriteSummary({
      fetchFunction: fetchWorkflowRun('2026-03-07T23:00:00.000Z'),
      now: DateTime.fromISO('2026-03-08T05:00:00.000Z', { zone: 'utc' }),
      repository: 'ustaxcourt/ef-cms',
      summaryPath: 'summary.md',
      token: 'actions-token',
      workflowRunId: '123',
    });

    expect(appendFileSync).toHaveBeenCalledWith(
      'summary.md',
      expect.stringContaining(
        'Workflow start target: 2026-03-08T00:00:00.000-05:00 America/New_York',
      ),
    );
  });
});
