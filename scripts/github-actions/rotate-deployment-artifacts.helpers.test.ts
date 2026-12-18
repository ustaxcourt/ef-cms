import fs from 'node:fs';
import {
  type DeploymentArtifact,
  formatDeploymentArtifactSummary,
  getWorkflowFilenameFromRef,
  rotateDeploymentArtifactsAndWriteSummary,
  rotateDeploymentArtifacts,
} from './rotate-deployment-artifacts.helpers';

const createArtifact = ({
  branch = 'develop',
  createdAt,
  id,
  name,
  runId,
  size = 10,
}: {
  branch?: string;
  createdAt: string;
  id: number;
  name: string;
  runId: number;
  size?: number;
}): DeploymentArtifact => ({
  created_at: createdAt,
  expired: false,
  id,
  name,
  size_in_bytes: size,
  workflow_run: {
    head_branch: branch,
    id: runId,
  },
});

const createFetchResponse = (body: unknown, status = 200): Response =>
  new Response(status === 204 ? null : JSON.stringify(body), { status });

const createArtifactApiFetch = ({
  artifactsByRunId = {},
  deleteStatus = 204,
  runArtifactsStatus = 200,
  runs,
  workflowRunsStatus = 200,
}: {
  artifactsByRunId?: Record<number, DeploymentArtifact[]>;
  deleteStatus?: number;
  runArtifactsStatus?: number;
  runs: { head_branch: string; id: number }[];
  workflowRunsStatus?: number;
}): jest.Mock<Promise<Response>, [string | URL | Request, RequestInit?]> =>
  jest.fn(
    (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      if (init?.method === 'DELETE') {
        return Promise.resolve(createFetchResponse(undefined, deleteStatus));
      }

      const requestUrl = new URL(String(input));
      if (
        requestUrl.pathname.endsWith(
          '/actions/workflows/build-and-deploy.yml/runs',
        )
      ) {
        return Promise.resolve(
          createFetchResponse(
            { total_count: runs.length, workflow_runs: runs },
            workflowRunsStatus,
          ),
        );
      }

      const runId = Number(
        /\/actions\/runs\/(\d+)\/artifacts$/u.exec(requestUrl.pathname)?.[1],
      );
      const artifacts = artifactsByRunId[runId] ?? [];
      return Promise.resolve(
        createFetchResponse(
          { artifacts, total_count: artifacts.length },
          runArtifactsStatus,
        ),
      );
    },
  );

describe('rotate-deployment-artifacts.helpers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getWorkflowFilenameFromRef', () => {
    it('extracts the workflow filename from GITHUB_WORKFLOW_REF', () => {
      expect(
        getWorkflowFilenameFromRef(
          'ustaxcourt/ef-cms/.github/workflows/build-and-deploy.yml@refs/heads/prod',
        ),
      ).toBe('build-and-deploy.yml');
    });

    it('extracts the filename from a nested workflow path', () => {
      expect(
        getWorkflowFilenameFromRef(
          'ustaxcourt/ef-cms/.github/workflows/deploy/build.yml@refs/heads/prod',
        ),
      ).toBe('build.yml');
    });

    it('rejects a value that does not contain a workflow file reference', () => {
      expect(() => getWorkflowFilenameFromRef('build-and-deploy.yml')).toThrow(
        'GITHUB_WORKFLOW_REF must identify a workflow file under .github/workflows.',
      );
    });
  });

  it('keeps current failure videos, deletes older videos, and reports retained sizes', async () => {
    const fetchFunction = createArtifactApiFetch({
      artifactsByRunId: {
        10: [
          createArtifact({
            createdAt: '2026-01-02T00:00:00Z',
            id: 1,
            name: 'build-and-deploy.yml-cypress-videos-shard-0',
            runId: 10,
            size: 100,
          }),
        ],
        11: [
          createArtifact({
            createdAt: '2026-01-03T00:00:00Z',
            id: 2,
            name: 'build-and-deploy.yml-cypress-videos-shard-0',
            runId: 11,
            size: 200,
          }),
          createArtifact({
            createdAt: '2026-01-03T00:00:00Z',
            id: 3,
            name: 'build-and-deploy.yml-cypress-junit-0',
            runId: 11,
            size: 20,
          }),
          createArtifact({
            createdAt: '2026-01-03T00:00:00Z',
            id: 4,
            name: 'build-and-deploy.yml-historical-test-file-times-abc',
            runId: 11,
            size: 5,
          }),
          createArtifact({
            createdAt: '2026-01-03T00:00:00Z',
            id: 7,
            name: 'unrelated-artifact',
            runId: 11,
          }),
        ],
        12: [
          createArtifact({
            branch: 'staging',
            createdAt: '2026-01-03T00:00:00Z',
            id: 5,
            name: 'build-and-deploy.yml-cypress-videos-shard-0',
            runId: 12,
          }),
        ],
        13: [
          createArtifact({
            branch: 'prod',
            createdAt: '2026-01-03T00:00:00Z',
            id: 6,
            name: 'build-and-deploy.yml-cypress-videos-shard-0',
            runId: 13,
          }),
        ],
      },
      runs: [
        { head_branch: 'develop', id: 10 },
        { head_branch: 'develop', id: 11 },
        { head_branch: 'staging', id: 12 },
        { head_branch: 'prod', id: 13 },
      ],
    });

    const result = await rotateDeploymentArtifacts({
      branch: 'develop',
      currentRunId: 11,
      fetchFunction,
      repository: 'ustaxcourt/ef-cms',
      token: 'actions-token',
      workflowFilename: 'build-and-deploy.yml',
    });

    expect(result).toEqual({
      deletedArtifactIds: [1],
      retainedVideoArtifactIds: [2],
      runSizeInBytes: {
        'Cypress videos': 200,
        'JUnit results': 20,
        'test timings': 5,
      },
      retainedSizeInBytes: {
        'Cypress videos': 200,
        'JUnit results': 20,
        'test timings': 5,
      },
    });
    expect(fetchFunction).toHaveBeenCalledTimes(6);
    expect(fetchFunction.mock.calls[5][1]?.method).toBe('DELETE');
    const workflowRunsUrl = new URL(String(fetchFunction.mock.calls[0][0]));
    expect(workflowRunsUrl.searchParams.get('branch')).toBe('develop');
    expect(workflowRunsUrl.searchParams.get('created')).toMatch(
      /^>\d{4}-\d{2}-\d{2}$/u,
    );
  });

  it('keeps the most recent prior failure evidence if the current run has no video artifacts', async () => {
    const fetchFunction = createArtifactApiFetch({
      artifactsByRunId: {
        10: [
          createArtifact({
            createdAt: '2026-01-02T00:00:00Z',
            id: 1,
            name: 'build-and-deploy.yml-cypress-videos-shard-0',
            runId: 10,
          }),
        ],
        11: [
          createArtifact({
            createdAt: '2026-01-03T00:00:00Z',
            id: 2,
            name: 'build-and-deploy.yml-cypress-videos-shard-1',
            runId: 11,
          }),
        ],
      },
      runs: [
        { head_branch: 'develop', id: 10 },
        { head_branch: 'develop', id: 11 },
      ],
    });

    const result = await rotateDeploymentArtifacts({
      branch: 'develop',
      currentRunId: 12,
      fetchFunction,
      repository: 'ustaxcourt/ef-cms',
      token: 'actions-token',
      workflowFilename: 'build-and-deploy.yml',
    });

    expect(result.retainedVideoArtifactIds).toEqual([2]);
    expect(result.deletedArtifactIds).toEqual([1]);
  });

  it('fails explicitly when artifact API requests fail', async () => {
    const failedFetch = createArtifactApiFetch({
      runs: [],
      workflowRunsStatus: 500,
    });

    await expect(
      rotateDeploymentArtifacts({
        branch: 'develop',
        currentRunId: 12,
        fetchFunction: failedFetch,
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowFilename: 'build-and-deploy.yml',
      }),
    ).rejects.toThrow(
      'GitHub artifact rotation request failed (500): GET https://api.github.com/repos/ustaxcourt/ef-cms/actions/workflows/build-and-deploy.yml/runs',
    );
  });

  it('fails explicitly when deleting an older video artifact fails', async () => {
    const fetchFunction = createArtifactApiFetch({
      artifactsByRunId: {
        10: [
          createArtifact({
            createdAt: '2026-01-02T00:00:00Z',
            id: 1,
            name: 'build-and-deploy.yml-cypress-videos-shard-0',
            runId: 10,
          }),
        ],
        11: [
          createArtifact({
            createdAt: '2026-01-03T00:00:00Z',
            id: 2,
            name: 'build-and-deploy.yml-cypress-videos-shard-0',
            runId: 11,
          }),
        ],
      },
      deleteStatus: 500,
      runs: [
        { head_branch: 'develop', id: 10 },
        { head_branch: 'develop', id: 11 },
      ],
    });

    await expect(
      rotateDeploymentArtifacts({
        branch: 'develop',
        currentRunId: 11,
        fetchFunction,
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowFilename: 'build-and-deploy.yml',
      }),
    ).rejects.toThrow(
      'GitHub artifact rotation request failed (500): DELETE ustaxcourt/ef-cms/actions/artifacts/1',
    );
  });

  it('paginates through workflow runs and their artifacts', async () => {
    const olderVideo = createArtifact({
      createdAt: '2026-01-02T00:00:00Z',
      id: 1,
      name: 'build-and-deploy.yml-cypress-videos-shard-0',
      runId: 10,
    });
    const olderJUnit = createArtifact({
      createdAt: '2026-01-02T00:00:00Z',
      id: 3,
      name: 'build-and-deploy.yml-cypress-junit-0',
      runId: 10,
    });
    const currentVideo = createArtifact({
      createdAt: '2026-01-03T00:00:00Z',
      id: 2,
      name: 'build-and-deploy.yml-cypress-videos-shard-0',
      runId: 11,
    });
    const fetchFunction = jest.fn(
      (
        input: string | URL | Request,
        init?: RequestInit,
      ): Promise<Response> => {
        if (init?.method === 'DELETE') {
          return Promise.resolve(createFetchResponse(undefined, 204));
        }

        const requestUrl = new URL(String(input));
        const page = Number(requestUrl.searchParams.get('page'));
        if (
          requestUrl.pathname.endsWith(
            '/actions/workflows/build-and-deploy.yml/runs',
          )
        ) {
          return Promise.resolve(
            createFetchResponse({
              total_count: 2,
              workflow_runs:
                page === 1
                  ? [{ head_branch: 'develop', id: 10 }]
                  : [{ head_branch: 'develop', id: 11 }],
            }),
          );
        }

        if (requestUrl.pathname.endsWith('/actions/runs/10/artifacts')) {
          return Promise.resolve(
            createFetchResponse({
              artifacts: page === 1 ? [olderVideo] : [olderJUnit],
              total_count: 2,
            }),
          );
        }

        return Promise.resolve(
          createFetchResponse({
            artifacts: [currentVideo],
            total_count: 1,
          }),
        );
      },
    );

    const result = await rotateDeploymentArtifacts({
      branch: 'develop',
      currentRunId: 11,
      fetchFunction,
      repository: 'ustaxcourt/ef-cms',
      token: 'actions-token',
      workflowFilename: 'build-and-deploy.yml',
    });

    expect(result.deletedArtifactIds).toEqual([1]);
    expect(result.retainedVideoArtifactIds).toEqual([2]);
    expect(fetchFunction).toHaveBeenCalledTimes(6);
    expect(
      new URL(String(fetchFunction.mock.calls[1][0])).searchParams.get('page'),
    ).toBe('2');
    expect(
      new URL(String(fetchFunction.mock.calls[3][0])).searchParams.get('page'),
    ).toBe('2');
  });

  it('uses the default fetch function when one is not supplied', async () => {
    const fetchFunction = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      createFetchResponse({
        workflow_runs: [],
        total_count: 0,
      }),
    );

    await expect(
      rotateDeploymentArtifacts({
        branch: 'prod',
        currentRunId: 12,
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowFilename: 'build-and-deploy.yml',
      }),
    ).resolves.toEqual({
      deletedArtifactIds: [],
      retainedVideoArtifactIds: [],
      runSizeInBytes: {
        'Cypress videos': 0,
        'JUnit results': 0,
        'test timings': 0,
      },
      retainedSizeInBytes: {
        'Cypress videos': 0,
        'JUnit results': 0,
        'test timings': 0,
      },
    });

    const workflowRunsUrl = new URL(String(fetchFunction.mock.calls[0][0]));
    expect(workflowRunsUrl.pathname).toBe(
      '/repos/ustaxcourt/ef-cms/actions/workflows/build-and-deploy.yml/runs',
    );
    expect(workflowRunsUrl.searchParams.get('branch')).toBe('prod');
    expect(workflowRunsUrl.searchParams.get('created')).toMatch(
      /^>\d{4}-\d{2}-\d{2}$/u,
    );
  });

  describe('formatDeploymentArtifactSummary', () => {
    const result = {
      deletedArtifactIds: [1],
      retainedVideoArtifactIds: [2],
      runSizeInBytes: {
        'Cypress videos': 10,
        'JUnit results': 20,
        'test timings': 30,
      },
      retainedSizeInBytes: {
        'Cypress videos': 40,
        'JUnit results': 50,
        'test timings': 60,
      },
    };

    it('reports artifact sizes and IDs', () => {
      const summary = formatDeploymentArtifactSummary({
        result,
        workflowFilename: 'build-and-deploy.yml',
      });

      expect(summary).toContain('| Current-run Cypress videos | 10 |');
      expect(summary).toContain('| Retained branch test timings | 60 |');
      expect(summary).toContain('Retained video artifact IDs: 2');
      expect(summary).toContain('Deleted older video artifact IDs: 1');
    });

    it('reports when there are no retained or deleted videos', () => {
      const summary = formatDeploymentArtifactSummary({
        result: {
          ...result,
          deletedArtifactIds: [],
          retainedVideoArtifactIds: [],
        },
        workflowFilename: 'build-and-deploy.yml',
      });

      expect(summary).toContain('Retained video artifact IDs: none');
      expect(summary).toContain('Deleted older video artifact IDs: none');
    });
  });

  describe('rotateDeploymentArtifactsAndWriteSummary', () => {
    it('rejects invalid current run IDs', async () => {
      const options = {
        branch: 'prod',
        repository: 'ustaxcourt/ef-cms',
        summaryPath: 'summary.md',
        token: 'actions-token',
        workflowRef:
          'ustaxcourt/ef-cms/.github/workflows/build-and-deploy.yml@refs/heads/prod',
      };

      await expect(
        rotateDeploymentArtifactsAndWriteSummary({
          ...options,
          currentRunId: 'not-a-number',
        }),
      ).rejects.toThrow('GITHUB_RUN_ID must be a positive safe integer');

      await expect(
        rotateDeploymentArtifactsAndWriteSummary({
          ...options,
          currentRunId: '0',
        }),
      ).rejects.toThrow('GITHUB_RUN_ID must be a positive safe integer');
    });

    it('rotates current-run artifacts and appends a storage summary', async () => {
      const artifacts = [
        createArtifact({
          createdAt: '2026-01-03T00:00:00Z',
          id: 2,
          name: 'build-and-deploy.yml-cypress-videos-shard-0',
          runId: 11,
          size: 200,
        }),
        createArtifact({
          createdAt: '2026-01-03T00:00:00Z',
          id: 3,
          name: 'build-and-deploy.yml-cypress-junit-0',
          runId: 11,
          size: 20,
        }),
      ];
      const fetchFunction = createArtifactApiFetch({
        artifactsByRunId: { 11: artifacts },
        runs: [{ head_branch: 'develop', id: 11 }],
      });
      const appendFileSync = jest
        .spyOn(fs, 'appendFileSync')
        .mockImplementation(() => {});

      await rotateDeploymentArtifactsAndWriteSummary({
        branch: 'develop',
        currentRunId: '11',
        fetchFunction,
        repository: 'ustaxcourt/ef-cms',
        summaryPath: 'summary.md',
        token: 'actions-token',
        workflowRef:
          'ustaxcourt/ef-cms/.github/workflows/build-and-deploy.yml@refs/heads/prod',
      });

      expect(appendFileSync).toHaveBeenCalledWith(
        'summary.md',
        expect.stringContaining('| Current-run Cypress videos | 200 |'),
      );
      expect(appendFileSync).toHaveBeenCalledWith(
        'summary.md',
        expect.stringContaining('Retained video artifact IDs: 2'),
      );
    });
  });
});
