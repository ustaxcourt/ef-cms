import { DateTime } from 'luxon';
import {
  createGithubAppInstallationToken,
  parseGithubAppCredentials,
} from '../../../../scripts/github-actions/github-app-auth.helpers';
import { dispatchProductionSwitchWorkflow } from '../../../../scripts/github-actions/dispatch-deployment-workflow.helpers';
import {
  isProductionDeploymentCandidateDue,
  parseProductionDeploymentCandidate,
} from '../../../../scripts/github-actions/deployment-candidate.helpers';

type GitHubFetch = typeof fetch;

export type ProductionSwitchDispatchResult = {
  status: 'no-candidate' | 'not-ready' | 'waiting' | 'dispatched';
  workflowRunId?: string;
};

export const dispatchReadyProductionCandidate = async ({
  candidateValue,
  createInstallationToken = createGithubAppInstallationToken,
  fetchFunction,
  getSecretValue,
  now = DateTime.now(),
  repository,
  secretId,
  workflowFileName,
}: {
  candidateValue?: string;
  createInstallationToken?: typeof createGithubAppInstallationToken;
  fetchFunction?: GitHubFetch;
  getSecretValue: (secretId: string) => Promise<string>;
  now?: DateTime;
  repository: string;
  secretId: string;
  workflowFileName: string;
}): Promise<ProductionSwitchDispatchResult> => {
  if (!candidateValue) {
    return { status: 'no-candidate' };
  }

  const candidate = parseProductionDeploymentCandidate(candidateValue);
  if (candidate.status !== 'ready') {
    return { status: 'not-ready', workflowRunId: candidate.workflowRunId };
  }

  if (!isProductionDeploymentCandidateDue({ candidate, now })) {
    return { status: 'waiting', workflowRunId: candidate.workflowRunId };
  }

  const credentials = parseGithubAppCredentials(await getSecretValue(secretId));
  const token = await createInstallationToken({
    ...credentials,
    repository,
  });
  await dispatchProductionSwitchWorkflow({
    fetchFunction,
    repository,
    token,
    workflowRunId: candidate.workflowRunId,
    workflowFileName,
  });

  return { status: 'dispatched', workflowRunId: candidate.workflowRunId };
};
