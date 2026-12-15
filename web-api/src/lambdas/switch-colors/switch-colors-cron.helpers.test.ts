import { DateTime } from 'luxon';
import { approveGitHubEnvironmentAtSundayMidnight } from './switch-colors-cron.helpers';

type WorkflowRun = {
  id: number;
  run_started_at: string;
  status: string;
};

const createGetSecretValue = (
  token: string,
): ((secretId: string) => Promise<string>) =>
  jest.fn().mockResolvedValue(JSON.stringify({ token }));

const createGitHubResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });

const createWorkflowRunsResponse = (workflowRuns: WorkflowRun[]) =>
  createGitHubResponse({
    total_count: workflowRuns.length,
    workflow_runs: workflowRuns,
  });

describe('switch-colors-cron.helpers', () => {
  const now = DateTime.fromISO('2026-03-08T05:00:00.000Z', { zone: 'utc' });
  const workflowFileName = 'build-and-deploy.yml';
  const readyRun: WorkflowRun = {
    id: 123,
    run_started_at: '2026-03-07T23:00:00.000Z',
    status: 'in_progress',
  };
  const getSecretValue = createGetSecretValue('review-token');

  it('approves a pending production gate after the next Sunday ET midnight', async () => {
    const fetchFunction = jest
      .fn()
      .mockResolvedValueOnce(createWorkflowRunsResponse([readyRun]))
      .mockResolvedValueOnce(
        createGitHubResponse([
          {
            current_user_can_approve: true,
            environment: { id: 45, name: 'prod-color-switch' },
          },
        ]),
      )
      .mockResolvedValueOnce(createGitHubResponse({}));

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction,
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).resolves.toEqual({
      approvedRunIds: [123],
      pendingRunIds: [123],
      waitingRunIds: [],
    });

    expect(fetchFunction).toHaveBeenNthCalledWith(
      1,
      'https://api.github.com/repos/ustaxcourt/ef-cms/actions/workflows/build-and-deploy.yml/runs?per_page=100&page=1&status=in_progress&branch=prod',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer review-token',
        }),
      }),
    );
    expect(fetchFunction).toHaveBeenNthCalledWith(
      3,
      'https://api.github.com/repos/ustaxcourt/ef-cms/actions/runs/123/pending_deployments',
      expect.objectContaining({
        body: JSON.stringify({
          comment:
            'Scheduled production color switch approval after Sunday ET midnight.',
          environment_ids: [45],
          state: 'approved',
        }),
        method: 'POST',
      }),
    );
  });

  it('keeps early runs pending and ignores runs with no matching environment gate', async () => {
    const nowAfterSunday = DateTime.fromISO('2026-03-11T12:00:00.000Z', {
      zone: 'utc',
    });
    const previousSundayRun: WorkflowRun = {
      ...readyRun,
      run_started_at: '2026-03-08T06:00:00.000Z',
    };
    const earlyRun: WorkflowRun = {
      ...readyRun,
      id: 124,
      run_started_at: '2026-03-09T12:00:00.000Z',
      status: 'in_progress',
    };
    const fetchFunction = jest
      .fn()
      .mockResolvedValueOnce(
        createWorkflowRunsResponse([previousSundayRun, earlyRun]),
      )
      .mockResolvedValueOnce(
        createGitHubResponse([
          {
            current_user_can_approve: true,
            environment: { id: 45, name: 'prod-color-switch' },
          },
        ]),
      )
      .mockResolvedValueOnce(createGitHubResponse({}));

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction,
        getSecretValue,
        now: nowAfterSunday,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).resolves.toEqual({
      approvedRunIds: [123],
      pendingRunIds: [123],
      waitingRunIds: [124],
    });
    expect(fetchFunction).toHaveBeenCalledTimes(3);

    const noDeploymentFetch = jest
      .fn()
      .mockResolvedValueOnce(createWorkflowRunsResponse([previousSundayRun]))
      .mockResolvedValueOnce(createGitHubResponse([]));

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: noDeploymentFetch,
        getSecretValue,
        now: nowAfterSunday,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).resolves.toEqual({
      approvedRunIds: [],
      pendingRunIds: [],
      waitingRunIds: [],
    });
  });

  it('skips runs no longer in progress and fails closed on malformed start times or unauthorized reviewers', async () => {
    const completedRun = { ...readyRun, status: 'completed' };
    const completedFetch = jest
      .fn()
      .mockResolvedValueOnce(createWorkflowRunsResponse([completedRun]));

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: completedFetch,
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).resolves.toEqual({
      approvedRunIds: [],
      pendingRunIds: [],
      waitingRunIds: [],
    });
    expect(completedFetch).toHaveBeenCalledTimes(1);

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: jest.fn().mockResolvedValueOnce(
          createGitHubResponse({
            total_count: 1,
            workflow_runs: [{ id: 125, status: 'in_progress' }],
          }),
        ),
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).rejects.toThrow(
      'GitHub did not return a start time for workflow run 125',
    );

    const invalidStartRun = {
      ...readyRun,
      run_started_at: 'not-an-iso-date',
    };
    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: jest
          .fn()
          .mockResolvedValueOnce(createWorkflowRunsResponse([invalidStartRun])),
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).rejects.toThrow('Invalid workflow start time: not-an-iso-date');

    const unauthorizedFetch = jest
      .fn()
      .mockResolvedValueOnce(createWorkflowRunsResponse([readyRun]))
      .mockResolvedValueOnce(
        createGitHubResponse([
          {
            current_user_can_approve: false,
            environment: { id: 45, name: 'prod-color-switch' },
          },
        ]),
      );

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: unauthorizedFetch,
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).rejects.toThrow(
      'GitHub token is not an allowed reviewer for environment prod-color-switch',
    );
  });

  it('reports malformed secrets and GitHub API errors explicitly', async () => {
    for (const secretValue of [
      '',
      JSON.stringify(null),
      JSON.stringify({}),
      JSON.stringify({ token: '' }),
      JSON.stringify({ token: 123 }),
    ]) {
      await expect(
        approveGitHubEnvironmentAtSundayMidnight({
          environmentName: 'prod-color-switch',
          fetchFunction: jest.fn(),
          getSecretValue: jest.fn().mockResolvedValue(secretValue),
          now,
          repository: 'ustaxcourt/ef-cms',
          secretId: 'prod-github-actions-deployment-review',
          workflowFileName,
        }),
      ).rejects.toThrow();
    }

    const failedRunsFetch = jest
      .fn()
      .mockResolvedValue(createGitHubResponse({}, 500));
    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: failedRunsFetch,
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).rejects.toThrow('GitHub API request failed (500)');
  });

  it('paginates workflow runs and treats concurrent approvals as handled', async () => {
    const previousPage = Array.from({ length: 100 }, (_, index) => ({
      ...readyRun,
      id: index + 1,
    }));
    const paginationFetch = jest
      .fn()
      .mockResolvedValueOnce(
        createGitHubResponse({
          total_count: 101,
          workflow_runs: previousPage,
        }),
      )
      .mockResolvedValueOnce(
        createWorkflowRunsResponse([{ ...readyRun, id: 101 }]),
      )
      .mockImplementation(() => Promise.resolve(createGitHubResponse([])));

    const result = await approveGitHubEnvironmentAtSundayMidnight({
      environmentName: 'prod-color-switch',
      fetchFunction: paginationFetch,
      getSecretValue,
      now,
      repository: 'ustaxcourt/ef-cms',
      secretId: 'prod-github-actions-deployment-review',
      workflowFileName,
    });

    expect(result.pendingRunIds).toEqual([]);
    expect(paginationFetch).toHaveBeenCalledTimes(103);
    expect(paginationFetch.mock.calls[1][0]).toContain('page=2');

    const conflictFetch = jest
      .fn()
      .mockResolvedValueOnce(createWorkflowRunsResponse([readyRun]))
      .mockResolvedValueOnce(
        createGitHubResponse([
          {
            current_user_can_approve: true,
            environment: { id: 45, name: 'prod-color-switch' },
          },
        ]),
      )
      .mockResolvedValueOnce(createGitHubResponse({}, 409));

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: conflictFetch,
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).resolves.toEqual({
      approvedRunIds: [],
      pendingRunIds: [123],
      waitingRunIds: [],
    });

    const failedApprovalFetch = jest
      .fn()
      .mockResolvedValueOnce(createWorkflowRunsResponse([readyRun]))
      .mockResolvedValueOnce(
        createGitHubResponse([
          {
            current_user_can_approve: true,
            environment: { id: 45, name: 'prod-color-switch' },
          },
        ]),
      )
      .mockResolvedValueOnce(createGitHubResponse({}, 403));

    await expect(
      approveGitHubEnvironmentAtSundayMidnight({
        environmentName: 'prod-color-switch',
        fetchFunction: failedApprovalFetch,
        getSecretValue,
        now,
        repository: 'ustaxcourt/ef-cms',
        secretId: 'prod-github-actions-deployment-review',
        workflowFileName,
      }),
    ).rejects.toThrow(
      'GitHub deployment approval failed (403) for prod-color-switch',
    );
  });
});
