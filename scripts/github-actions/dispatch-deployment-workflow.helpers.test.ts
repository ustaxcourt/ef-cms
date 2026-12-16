import {
  dispatchLowerDeploymentWorkflow,
  dispatchProductionSwitchWorkflow,
} from './dispatch-deployment-workflow.helpers';

const repository = 'ustaxcourt/ef-cms';

describe('dispatch-deployment-workflow.helpers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('dispatchLowerDeploymentWorkflow', () => {
    it('dispatches only the requested lower environment branch', async () => {
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchLowerDeploymentWorkflow({
        branch: 'experimental4',
        fetchFunction,
        repository,
        token: 'deployment-token',
      });

      expect(fetchFunction).toHaveBeenCalledWith(
        `https://api.github.com/repos/${repository}/actions/workflows/build-and-deploy.yml/dispatches`,
        {
          body: JSON.stringify({ ref: 'experimental4' }),
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: 'Bearer deployment-token',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          method: 'POST',
        },
      );
    });

    it('rejects branches that are not configured for lower deployments', async () => {
      const fetchFunction = jest.fn();

      await expect(
        dispatchLowerDeploymentWorkflow({
          branch: 'prod',
          fetchFunction,
          repository,
          token: 'deployment-token',
        }),
      ).rejects.toThrow('Unsupported lower deployment branch: prod');
      expect(fetchFunction).not.toHaveBeenCalled();
    });

    it('propagates GitHub API failures', async () => {
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 403 }));

      await expect(
        dispatchLowerDeploymentWorkflow({
          branch: 'test',
          fetchFunction,
          repository,
          token: 'deployment-token',
        }),
      ).rejects.toThrow(
        'GitHub lower deployment dispatch failed (403) for test',
      );
    });

    it('uses the default fetch function when one is not supplied', async () => {
      const fetchFunction = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchLowerDeploymentWorkflow({
        branch: 'develop',
        repository,
        token: 'deployment-token',
      });

      expect(fetchFunction).toHaveBeenCalledWith(
        `https://api.github.com/repos/${repository}/actions/workflows/build-and-deploy.yml/dispatches`,
        expect.any(Object),
      );
    });
  });

  describe('dispatchProductionSwitchWorkflow', () => {
    it('uses the global fetch implementation by default', async () => {
      const fetchFunction = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchProductionSwitchWorkflow({
        repository,
        token: 'deployment-token',
        workflowRunId: '12345',
      });

      expect(fetchFunction).toHaveBeenCalledWith(
        `https://api.github.com/repos/${repository}/actions/workflows/switch-colors-and-cleanup.yml/dispatches`,
        expect.any(Object),
      );
    });

    it('dispatches the selected build to the production switch workflow', async () => {
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchProductionSwitchWorkflow({
        fetchFunction,
        repository,
        token: 'deployment-token',
        workflowRunId: '12345',
      });

      expect(fetchFunction).toHaveBeenCalledWith(
        `https://api.github.com/repos/${repository}/actions/workflows/switch-colors-and-cleanup.yml/dispatches`,
        {
          body: JSON.stringify({
            ref: 'prod',
            inputs: {
              deployment_run_id: '12345',
              override_time_window: 'false',
            },
          }),
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: 'Bearer deployment-token',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          method: 'POST',
        },
      );
    });

    it('dispatches hotfix overrides and rejects invalid run IDs or API errors', async () => {
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchProductionSwitchWorkflow({
        fetchFunction,
        repository,
        token: 'deployment-token',
        workflowRunId: '12345',
        overrideTimeWindow: true,
      });

      expect(fetchFunction).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            ref: 'prod',
            inputs: {
              deployment_run_id: '12345',
              override_time_window: 'true',
            },
          }),
        }),
      );

      await expect(
        dispatchProductionSwitchWorkflow({
          fetchFunction,
          repository,
          token: 'deployment-token',
          workflowRunId: 'not-a-run-id',
        }),
      ).rejects.toThrow('Invalid production build run ID: not-a-run-id');

      await expect(
        dispatchProductionSwitchWorkflow({
          fetchFunction: jest
            .fn()
            .mockResolvedValue(new Response(null, { status: 403 })),
          repository,
          token: 'deployment-token',
          workflowRunId: '12345',
        }),
      ).rejects.toThrow(
        'GitHub production switch dispatch failed (403) for build 12345',
      );
    });
  });
});
