type DeploymentWorkflowFetchFunction = typeof fetch;

const LOWER_DEPLOYMENT_BRANCHES: Set<string> = new Set([
  'develop',
  'experimental1',
  'experimental2',
  'experimental3',
  'experimental4',
  'experimental5',
  'experimental6',
  'experimental7',
  'experimental8',
  'experimental9',
  'irs',
  'migration',
  'staging',
  'test',
]);

export const isLowerDeploymentBranch = (branch: string): boolean =>
  LOWER_DEPLOYMENT_BRANCHES.has(branch);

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

  const response = await fetchFunction(
    `https://api.github.com/repos/${repository}/actions/workflows/build-and-deploy.yml/dispatches`,
    {
      body: JSON.stringify({ ref: branch }),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      method: 'POST',
    },
  );

  if (!response.ok) {
    throw new Error(
      `GitHub lower deployment dispatch failed (${response.status}) for ${branch}`,
    );
  }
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

  const response = await fetchFunction(
    `https://api.github.com/repos/${repository}/actions/workflows/${encodeURIComponent(workflowFileName)}/dispatches`,
    {
      body: JSON.stringify({
        ref: 'prod',
        inputs: {
          deployment_run_id: workflowRunId,
          override_time_window: String(overrideTimeWindow),
        },
      }),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      method: 'POST',
    },
  );

  if (!response.ok) {
    throw new Error(
      `GitHub production switch dispatch failed (${response.status}) for build ${workflowRunId}`,
    );
  }
};
