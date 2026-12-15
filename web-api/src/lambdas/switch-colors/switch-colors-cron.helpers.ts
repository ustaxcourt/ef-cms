import { DateTime } from 'luxon';
import { hasReachedSundayMidnightForWorkflow } from '../../../../scripts/github-actions/deployment-window.helpers';

type GitHubWorkflowRun = {
  id: number;
  run_started_at?: string;
  status?: string;
};

type GitHubWorkflowRunsResponse = {
  total_count: number;
  workflow_runs: GitHubWorkflowRun[];
};

type PendingDeployment = {
  current_user_can_approve: boolean;
  environment: {
    id: number;
    name: string;
  };
};

type GitHubFetch = typeof fetch;

type GitHubApiOptions = {
  fetchFunction: GitHubFetch;
  token: string;
};

export type DeploymentApprovalResult = {
  approvedRunIds: number[];
  pendingRunIds: number[];
  waitingRunIds: number[];
};

const githubApiGet = async <T>({
  fetchFunction,
  token,
  url,
}: GitHubApiOptions & { url: string }): Promise<T> => {
  const response = await fetchFunction(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub API request failed (${response.status})`);
  }

  return (await response.json()) as T;
};

const getDeploymentReviewToken = async ({
  getSecretValue,
  secretId,
}: {
  getSecretValue: (secretId: string) => Promise<string>;
  secretId: string;
}): Promise<string> => {
  const parsedSecret: unknown = JSON.parse(await getSecretValue(secretId));
  if (
    typeof parsedSecret !== 'object' ||
    parsedSecret === null ||
    !('token' in parsedSecret) ||
    typeof parsedSecret.token !== 'string' ||
    !parsedSecret.token
  ) {
    throw new Error(
      `GitHub deployment review secret ${secretId} must contain a non-empty token`,
    );
  }

  return parsedSecret.token;
};

const getInProgressWorkflowRuns = async ({
  fetchFunction,
  repository,
  token,
  workflowFileName,
}: GitHubApiOptions & {
  repository: string;
  workflowFileName: string;
}): Promise<GitHubWorkflowRun[]> => {
  const workflowRuns: GitHubWorkflowRun[] = [];
  let page = 1;
  let totalCount = 0;
  const workflowPath = encodeURIComponent(workflowFileName);

  do {
    const response = await githubApiGet<GitHubWorkflowRunsResponse>({
      fetchFunction,
      token,
      url: `https://api.github.com/repos/${repository}/actions/workflows/${workflowPath}/runs?per_page=100&page=${page}&status=in_progress&branch=prod`,
    });

    workflowRuns.push(...response.workflow_runs);
    totalCount = response.total_count;
    page += 1;
  } while (workflowRuns.length < totalCount);

  return workflowRuns;
};

export const approveGitHubEnvironmentAtSundayMidnight = async ({
  environmentName,
  fetchFunction = fetch,
  getSecretValue,
  now = DateTime.now(),
  repository,
  secretId,
  workflowFileName,
}: {
  environmentName: string;
  fetchFunction?: GitHubFetch;
  getSecretValue: (secretId: string) => Promise<string>;
  now?: DateTime;
  repository: string;
  secretId: string;
  workflowFileName: string;
}): Promise<DeploymentApprovalResult> => {
  const token = await getDeploymentReviewToken({
    getSecretValue,
    secretId,
  });
  const workflowRuns = await getInProgressWorkflowRuns({
    fetchFunction,
    repository,
    token,
    workflowFileName,
  });

  const result: DeploymentApprovalResult = {
    approvedRunIds: [],
    pendingRunIds: [],
    waitingRunIds: [],
  };

  for (const workflowRun of workflowRuns) {
    if (workflowRun.status !== 'in_progress') {
      continue;
    }

    if (!workflowRun.run_started_at) {
      throw new Error(
        `GitHub did not return a start time for workflow run ${workflowRun.id}`,
      );
    }

    if (
      !hasReachedSundayMidnightForWorkflow({
        now,
        workflowStartedAt: workflowRun.run_started_at,
      })
    ) {
      result.waitingRunIds.push(workflowRun.id);
      continue;
    }

    const runUrl = `https://api.github.com/repos/${repository}/actions/runs/${workflowRun.id}`;
    const pendingDeployments = await githubApiGet<PendingDeployment[]>({
      fetchFunction,
      token,
      url: `${runUrl}/pending_deployments`,
    });
    const pendingDeployment = pendingDeployments.find(
      deployment => deployment.environment.name === environmentName,
    );

    if (!pendingDeployment) {
      continue;
    }

    result.pendingRunIds.push(workflowRun.id);
    if (!pendingDeployment.current_user_can_approve) {
      throw new Error(
        `GitHub token is not an allowed reviewer for environment ${environmentName}`,
      );
    }

    const response = await fetchFunction(`${runUrl}/pending_deployments`, {
      body: JSON.stringify({
        comment:
          'Scheduled production color switch approval after Sunday ET midnight.',
        environment_ids: [pendingDeployment.environment.id],
        state: 'approved',
      }),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      method: 'POST',
    });

    if (response.status === 409) {
      continue;
    }

    if (!response.ok) {
      throw new Error(
        `GitHub deployment approval failed (${response.status}) for ${environmentName}`,
      );
    }

    result.approvedRunIds.push(workflowRun.id);
  }

  return result;
};
