import fs from 'node:fs';
import {
  type DeploymentArtifact,
  formatDeploymentArtifactSummary,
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

describe('rotate-deployment-artifacts.helpers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps current failure videos, deletes older videos, and reports retained sizes', async () => {
    const artifacts: DeploymentArtifact[] = [
      createArtifact({
        createdAt: '2026-01-02T00:00:00Z',
        id: 1,
        name: 'build-and-deploy.yml-cypress-videos-shard-0',
        runId: 10,
        size: 100,
      }),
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
        branch: 'staging',
        createdAt: '2026-01-03T00:00:00Z',
        id: 5,
        name: 'build-and-deploy.yml-cypress-videos-shard-0',
        runId: 12,
      }),
      createArtifact({
        branch: 'prod',
        createdAt: '2026-01-03T00:00:00Z',
        id: 6,
        name: 'build-and-deploy.yml-cypress-videos-shard-0',
        runId: 11,
      }),
      createArtifact({
        createdAt: '2026-01-03T00:00:00Z',
        id: 7,
        name: 'unrelated-artifact',
        runId: 11,
      }),
    ];
    const fetchFunction = jest.fn(
      (
        _input: string | URL | Request,
        init?: RequestInit,
      ): Promise<Response> => {
        if (init?.method === 'DELETE') {
          return Promise.resolve(createFetchResponse(undefined, 204));
        }

        return Promise.resolve(
          createFetchResponse({
            artifacts,
            total_count: artifacts.length,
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
    expect(fetchFunction).toHaveBeenCalledTimes(2);
    expect(fetchFunction.mock.calls[1][1]?.method).toBe('DELETE');
  });

  it('keeps the most recent prior failure evidence if the current run has no video artifacts', async () => {
    const artifacts: DeploymentArtifact[] = [
      createArtifact({
        createdAt: '2026-01-02T00:00:00Z',
        id: 1,
        name: 'build-and-deploy.yml-cypress-videos-shard-0',
        runId: 10,
      }),
      createArtifact({
        createdAt: '2026-01-03T00:00:00Z',
        id: 2,
        name: 'build-and-deploy.yml-cypress-videos-shard-1',
        runId: 11,
      }),
    ];
    const fetchFunction = jest.fn(
      (
        _input: string | URL | Request,
        init?: RequestInit,
      ): Promise<Response> =>
        init?.method === 'DELETE'
          ? Promise.resolve(createFetchResponse(undefined, 204))
          : Promise.resolve(
              createFetchResponse({
                artifacts,
                total_count: artifacts.length,
              }),
            ),
    );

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
    const failedFetch = jest
      .fn()
      .mockResolvedValue(createFetchResponse(undefined, 500));

    await expect(
      rotateDeploymentArtifacts({
        branch: 'develop',
        currentRunId: 12,
        fetchFunction: failedFetch,
        repository: 'ustaxcourt/ef-cms',
        token: 'actions-token',
        workflowFilename: 'build-and-deploy.yml',
      }),
    ).rejects.toThrow('GitHub artifact rotation request failed (500): GET');
  });

  it('fails explicitly when deleting an older video artifact fails', async () => {
    const fetchFunction = jest
      .fn()
      .mockResolvedValueOnce(
        createFetchResponse({
          artifacts: [
            createArtifact({
              createdAt: '2026-01-02T00:00:00Z',
              id: 1,
              name: 'build-and-deploy.yml-cypress-videos-shard-0',
              runId: 10,
            }),
            createArtifact({
              createdAt: '2026-01-03T00:00:00Z',
              id: 2,
              name: 'build-and-deploy.yml-cypress-videos-shard-0',
              runId: 11,
            }),
          ],
          total_count: 2,
        }),
      )
      .mockResolvedValueOnce(createFetchResponse({}, 500));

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

  it('uses the default fetch function when one is not supplied', async () => {
    const fetchFunction = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      createFetchResponse({
        artifacts: [],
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

    expect(fetchFunction).toHaveBeenCalledWith(
      'https://api.github.com/repos/ustaxcourt/ef-cms/actions/artifacts?per_page=100&page=1',
      expect.any(Object),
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
        workflowFilename: 'build-and-deploy.yml',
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
      const fetchFunction = jest.fn().mockResolvedValue(
        createFetchResponse({
          artifacts,
          total_count: artifacts.length,
        }),
      );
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
        workflowFilename: 'build-and-deploy.yml',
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
