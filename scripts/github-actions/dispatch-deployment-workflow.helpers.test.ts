import { generateKeyPairSync } from 'node:crypto';
import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import { mockClient } from 'aws-sdk-client-mock';
import {
  isLowerDeploymentBranch,
  dispatchWorkflow,
  dispatchLowerDeploymentWorkflow,
  dispatchLowerDeploymentWorkflowWithGithubApp,
  dispatchProductionSwitchWorkflow,
  getDispatchSecretValue,
} from './dispatch-deployment-workflow.helpers';
import {
  LOWER_DEPLOYMENT_BRANCHES,
  PRODUCTION_ENVIRONMENT_BRANCH,
  TEST_ENVIRONMENT_BRANCH,
} from './deployment-environment.helpers';

const repository = 'ustaxcourt/ef-cms';
const secretsManagerMock = mockClient(SecretsManagerClient);
const githubAppCredentials = {
  clientId: 'Iv1.test-client-id',
  privateKey: generateKeyPairSync('rsa', {
    modulusLength: 2048,
  })
    .privateKey.export({ format: 'pem', type: 'pkcs8' })
    .toString(),
};

describe('dispatch-deployment-workflow.helpers', () => {
  beforeEach(() => {
    secretsManagerMock.reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('recognizes configured lower deployment branches, but not production or feature branches', () => {
    for (const branch of LOWER_DEPLOYMENT_BRANCHES) {
      expect(isLowerDeploymentBranch(branch)).toBe(true);
    }

    expect(isLowerDeploymentBranch(PRODUCTION_ENVIRONMENT_BRANCH)).toBe(false);
    expect(isLowerDeploymentBranch('feature-branch')).toBe(false);
  });

  describe('getDispatchSecretValue', () => {
    it('reads the stored credentials secret', async () => {
      secretsManagerMock.on(GetSecretValueCommand).resolves({
        SecretString: JSON.stringify(githubAppCredentials),
      });

      await expect(
        getDispatchSecretValue({
          region: 'us-west-2',
          secretId: 'efcms-deployer',
        }),
      ).resolves.toEqual(JSON.stringify(githubAppCredentials));
      expect(
        secretsManagerMock.commandCalls(GetSecretValueCommand)[0].args[0].input,
      ).toEqual({ SecretId: 'efcms-deployer' });
    });

    it('rejects an empty stored credentials secret', async () => {
      secretsManagerMock.on(GetSecretValueCommand).resolves({});

      await expect(
        getDispatchSecretValue({
          region: 'us-west-2',
          secretId: 'efcms-deployer',
        }),
      ).rejects.toThrow(
        'GitHub App credentials secret efcms-deployer is empty or missing',
      );
    });

    it('uses an injected Secrets Manager client', async () => {
      secretsManagerMock.on(GetSecretValueCommand).resolves({
        SecretString: JSON.stringify(githubAppCredentials),
      });

      await getDispatchSecretValue({
        region: 'us-west-2',
        secretId: 'efcms-deployer',
        secretsManagerClient: new SecretsManagerClient({ region: 'us-west-2' }),
      });

      expect(
        secretsManagerMock.commandCalls(GetSecretValueCommand),
      ).toHaveLength(1);
    });
  });

  describe('dispatchWorkflow', () => {
    it('dispatches the selected workflow using global fetch by default', async () => {
      const fetchFunction = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchWorkflow({
        inputs: {
          deployment_run_id: '12345',
          override_time_window: 'false',
        },
        ref: PRODUCTION_ENVIRONMENT_BRANCH,
        repository,
        token: 'deployment-token',
        workflowFileName: 'switch-colors-and-cleanup.yml',
      });

      expect(fetchFunction).toHaveBeenCalledWith(
        `https://api.github.com/repos/${repository}/actions/workflows/switch-colors-and-cleanup.yml/dispatches`,
        {
          body: JSON.stringify({
            ref: PRODUCTION_ENVIRONMENT_BRANCH,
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
  });

  describe('dispatchLowerDeploymentWorkflowWithGithubApp', () => {
    it('loads credentials, mints an installation token, and dispatches the workflow', async () => {
      secretsManagerMock.on(GetSecretValueCommand).resolves({
        SecretString: JSON.stringify(githubAppCredentials),
      });
      const fetchFunction = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: 123 }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ token: 'installation-token' }), {
            status: 201,
          }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 204 }));

      await dispatchLowerDeploymentWorkflowWithGithubApp({
        branch: TEST_ENVIRONMENT_BRANCH,
        region: 'us-west-2',
        repository,
        secretId: 'efcms-deployer',
      });

      expect(fetchFunction).toHaveBeenCalledTimes(3);
      expect(fetchFunction).toHaveBeenLastCalledWith(
        `https://api.github.com/repos/${repository}/actions/workflows/build-and-deploy.yml/dispatches`,
        expect.objectContaining({
          body: JSON.stringify({ ref: TEST_ENVIRONMENT_BRANCH }),
          headers: expect.objectContaining({
            Authorization: 'Bearer installation-token',
          }),
        }),
      );
    });

    it('uses injected credential and token providers', async () => {
      const getSecretValue = jest
        .fn()
        .mockResolvedValue(JSON.stringify(githubAppCredentials));
      const createInstallationToken = jest
        .fn()
        .mockResolvedValue('installation-token');
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchLowerDeploymentWorkflowWithGithubApp({
        branch: TEST_ENVIRONMENT_BRANCH,
        createInstallationToken,
        fetchFunction,
        getSecretValue,
        region: 'us-west-2',
        repository,
        secretId: 'efcms-deployer',
      });

      expect(getSecretValue).toHaveBeenCalledWith({
        region: 'us-west-2',
        secretId: 'efcms-deployer',
      });
      expect(createInstallationToken).toHaveBeenCalledWith({
        ...githubAppCredentials,
        fetchFunction,
        repository,
      });
      expect(fetchFunction).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer installation-token',
          }),
        }),
      );
    });

    it('rejects unsupported branches before reading credentials', async () => {
      const getSecretValue = jest.fn();

      await expect(
        dispatchLowerDeploymentWorkflowWithGithubApp({
          branch: PRODUCTION_ENVIRONMENT_BRANCH,
          getSecretValue,
          region: 'us-west-2',
          repository,
          secretId: 'efcms-deployer',
        }),
      ).rejects.toThrow(
        `Unsupported lower deployment branch: ${PRODUCTION_ENVIRONMENT_BRANCH}`,
      );

      expect(getSecretValue).not.toHaveBeenCalled();
    });
  });

  describe('dispatchLowerDeploymentWorkflow', () => {
    it('dispatches to the test branch', async () => {
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchLowerDeploymentWorkflow({
        branch: TEST_ENVIRONMENT_BRANCH,
        fetchFunction,
        repository,
        token: 'deployment-token',
      });

      expect(fetchFunction).toHaveBeenCalledWith(
        `https://api.github.com/repos/${repository}/actions/workflows/build-and-deploy.yml/dispatches`,
        {
          body: JSON.stringify({ ref: TEST_ENVIRONMENT_BRANCH }),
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
          branch: PRODUCTION_ENVIRONMENT_BRANCH,
          fetchFunction,
          repository,
          token: 'deployment-token',
        }),
      ).rejects.toThrow(
        `Unsupported lower deployment branch: ${PRODUCTION_ENVIRONMENT_BRANCH}`,
      );
      expect(fetchFunction).not.toHaveBeenCalled();
    });

    it('propagates GitHub API failures', async () => {
      const fetchFunction = jest
        .fn()
        .mockResolvedValue(new Response(null, { status: 403 }));

      await expect(
        dispatchLowerDeploymentWorkflow({
          branch: TEST_ENVIRONMENT_BRANCH,
          fetchFunction,
          repository,
          token: 'deployment-token',
        }),
      ).rejects.toThrow(
        `GitHub lower deployment dispatch failed (403) for ${TEST_ENVIRONMENT_BRANCH}`,
      );
    });

    it('uses the default fetch function when one is not supplied', async () => {
      const fetchFunction = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(null, { status: 204 }));

      await dispatchLowerDeploymentWorkflow({
        branch: TEST_ENVIRONMENT_BRANCH,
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
            ref: PRODUCTION_ENVIRONMENT_BRANCH,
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
            ref: PRODUCTION_ENVIRONMENT_BRANCH,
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
