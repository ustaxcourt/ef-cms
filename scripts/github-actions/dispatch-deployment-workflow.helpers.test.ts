import { dispatchLowerDeploymentWorkflow } from './dispatch-deployment-workflow.helpers';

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

    it('requires a token and propagates GitHub API failures', async () => {
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 403 }));

      await expect(
        dispatchLowerDeploymentWorkflow({
          branch: 'test',
          fetchFunction,
          repository,
          token: '',
        }),
      ).rejects.toThrow('A GitHub Actions deployment token is required');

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
});
