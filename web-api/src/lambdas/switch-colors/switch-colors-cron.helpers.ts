import { DateTime } from 'luxon';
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

const getWorkflowDispatchToken = (secretValue: string): string => {
  let parsedSecret: unknown;
  try {
    parsedSecret = JSON.parse(secretValue);
  } catch {
    throw new Error('GitHub Actions dispatch secret is not valid JSON');
  }

  if (
    typeof parsedSecret !== 'object' ||
    parsedSecret === null ||
    !('token' in parsedSecret) ||
    typeof parsedSecret.token !== 'string' ||
    !parsedSecret.token
  ) {
    throw new Error(
      'GitHub Actions dispatch secret must contain a non-empty token',
    );
  }

  return parsedSecret.token;
};

export const dispatchReadyProductionCandidate = async ({
  candidateValue,
  fetchFunction,
  getSecretValue,
  now = DateTime.now(),
  repository,
  secretId,
  workflowFileName,
}: {
  candidateValue?: string;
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

  const token = getWorkflowDispatchToken(await getSecretValue(secretId));
  await dispatchProductionSwitchWorkflow({
    fetchFunction,
    repository,
    token,
    workflowRunId: candidate.workflowRunId,
    workflowFileName,
  });

  return { status: 'dispatched', workflowRunId: candidate.workflowRunId };
};
