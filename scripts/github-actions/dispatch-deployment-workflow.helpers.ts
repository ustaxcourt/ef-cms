import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import {
  createGithubAppInstallationToken,
  parseGithubAppCredentials,
} from './github-app-auth.helpers';
import {
  LOWER_DEPLOYMENT_BRANCHES,
  PRODUCTION_ENVIRONMENT_BRANCH,
} from './deployment-environment.helpers';

type DeploymentWorkflowFetchFunction = typeof fetch;

const lowerDeploymentBranches = new Set(LOWER_DEPLOYMENT_BRANCHES);

export const isLowerDeploymentBranch = (branch: string): boolean =>
  lowerDeploymentBranches.has(branch);

export const dispatchWorkflow = ({
  fetchFunction = fetch,
  inputs,
  ref,
  repository,
  token,
  workflowFileName,
}: {
  fetchFunction?: DeploymentWorkflowFetchFunction;
  inputs?: Record<string, string>;
  ref: string;
  repository: string;
  token: string;
  workflowFileName: string;
}): Promise<Response> =>
  fetchFunction(
    `https://api.github.com/repos/${repository}/actions/workflows/${encodeURIComponent(workflowFileName)}/dispatches`,
    {
      body: JSON.stringify(inputs ? { ref, inputs } : { ref }),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      method: 'POST',
    },
  );

export const dispatchLowerDeploymentWorkflow = async ({
  branch,
  fetchFunction = fetch,
  repository,
  token,
}: {
  branch: string;
  fetchFunction?: DeploymentWorkflowFetchFunction;
  repository: string;
  token: string;
}): Promise<void> => {
  if (!isLowerDeploymentBranch(branch)) {
    throw new Error(`Unsupported lower deployment branch: ${branch}`);
  }

  const response = await dispatchWorkflow({
    fetchFunction,
    ref: branch,
    repository,
    token,
    workflowFileName: 'build-and-deploy.yml',
  });

  if (!response.ok) {
    throw new Error(
      `GitHub lower deployment dispatch failed (${response.status}) for ${branch}`,
    );
  }
};

export const getDispatchSecretValue = async ({
  region,
  secretId,
  secretsManagerClient,
}: {
  region: string;
  secretId: string;
  secretsManagerClient?: Pick<SecretsManagerClient, 'send'>;
}): Promise<string> => {
  const client = secretsManagerClient ?? new SecretsManagerClient({ region });
  const { SecretString } = await client.send(
    new GetSecretValueCommand({ SecretId: secretId }),
  );

  if (!SecretString) {
    throw new Error(
      `GitHub App credentials secret ${secretId} is empty or missing`,
    );
  }

  return SecretString;
};

export const dispatchLowerDeploymentWorkflowWithGithubApp = async ({
  branch,
  createInstallationToken = createGithubAppInstallationToken,
  fetchFunction = fetch,
  getSecretValue = getDispatchSecretValue,
  region,
  repository,
  secretId,
}: {
  branch: string;
  createInstallationToken?: typeof createGithubAppInstallationToken;
  fetchFunction?: DeploymentWorkflowFetchFunction;
  getSecretValue?: (args: {
    region: string;
    secretId: string;
  }) => Promise<string>;
  region: string;
  repository: string;
  secretId: string;
}): Promise<void> => {
  if (!isLowerDeploymentBranch(branch)) {
    throw new Error(`Unsupported lower deployment branch: ${branch}`);
  }

  const credentials = parseGithubAppCredentials(
    await getSecretValue({ region, secretId }),
  );
  const token = await createInstallationToken({
    ...credentials,
    fetchFunction,
    repository,
  });

  await dispatchLowerDeploymentWorkflow({
    branch,
    fetchFunction,
    repository,
    token,
  });
};

export const dispatchProductionSwitchWorkflow = async ({
  fetchFunction = fetch,
  repository,
  token,
  workflowRunId,
  workflowFileName = 'switch-colors-and-cleanup.yml',
  overrideTimeWindow = false,
}: {
  fetchFunction?: DeploymentWorkflowFetchFunction;
  repository: string;
  token: string;
  workflowRunId: string;
  workflowFileName?: string;
  overrideTimeWindow?: boolean;
}): Promise<void> => {
  if (!/^\d+$/u.test(workflowRunId)) {
    throw new Error(`Invalid production build run ID: ${workflowRunId}`);
  }

  const response = await dispatchWorkflow({
    fetchFunction,
    inputs: {
      deployment_run_id: workflowRunId,
      override_time_window: String(overrideTimeWindow),
    },
    ref: PRODUCTION_ENVIRONMENT_BRANCH,
    repository,
    token,
    workflowFileName,
  });

  if (!response.ok) {
    throw new Error(
      `GitHub production switch dispatch failed (${response.status}) for build ${workflowRunId}`,
    );
  }
};
