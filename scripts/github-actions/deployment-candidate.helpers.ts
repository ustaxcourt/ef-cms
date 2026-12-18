import { DateTime } from 'luxon';
import { hasReachedSundayMidnightForWorkflow } from './deployment-window.helpers';

export type DeploymentCandidateStatus =
  'deploying' | 'ready' | 'switching' | 'switched';

export type ProductionDeploymentCandidate = {
  status: DeploymentCandidateStatus;
  workflowRunId: string;
  commitSha: string;
  environment: 'prod';
  deployingColor: 'blue' | 'green';
  startedAt: string;
  readyAt?: string;
  switchWorkflowRunId?: string;
  switchedAt?: string;
};

type ValidCandidateFields = {
  status: DeploymentCandidateStatus;
  workflowRunId: string;
  commitSha: string;
  environment: 'prod';
  deployingColor: 'blue' | 'green';
  startedAt: string;
};

const hasRequiredCandidateFields = (
  candidate: unknown,
): candidate is Record<string, unknown> =>
  typeof candidate === 'object' &&
  candidate !== null &&
  'status' in candidate &&
  'workflowRunId' in candidate &&
  'commitSha' in candidate &&
  'environment' in candidate &&
  'deployingColor' in candidate &&
  'startedAt' in candidate;

const isValidCandidateFields = (
  candidate: Record<string, unknown>,
): candidate is Record<string, unknown> & ValidCandidateFields =>
  (candidate.status === 'deploying' ||
    candidate.status === 'ready' ||
    candidate.status === 'switching' ||
    candidate.status === 'switched') &&
  typeof candidate.workflowRunId === 'string' &&
  /^\d+$/u.test(candidate.workflowRunId) &&
  typeof candidate.commitSha === 'string' &&
  /^[0-9a-f]{40}$/iu.test(candidate.commitSha) &&
  candidate.environment === 'prod' &&
  (candidate.deployingColor === 'blue' ||
    candidate.deployingColor === 'green') &&
  typeof candidate.startedAt === 'string';

export const parseProductionDeploymentCandidate = (
  candidateValue: string,
): ProductionDeploymentCandidate => {
  let parsedCandidate: unknown;
  try {
    parsedCandidate = JSON.parse(candidateValue);
  } catch {
    throw new Error('Production deployment candidate is not valid JSON');
  }

  if (!hasRequiredCandidateFields(parsedCandidate)) {
    throw new Error(
      'Production deployment candidate is missing required fields',
    );
  }

  if (!isValidCandidateFields(parsedCandidate)) {
    throw new Error('Production deployment candidate has invalid fields');
  }

  const candidate = parsedCandidate;
  const startTime = DateTime.fromISO(candidate.startedAt, { setZone: true });
  if (!startTime.isValid) {
    throw new Error(
      'Production deployment candidate has an invalid start time',
    );
  }

  return {
    status: candidate.status,
    workflowRunId: candidate.workflowRunId,
    commitSha: candidate.commitSha,
    environment: 'prod',
    deployingColor: candidate.deployingColor,
    startedAt: candidate.startedAt,
    ...(typeof candidate.readyAt === 'string'
      ? { readyAt: candidate.readyAt }
      : {}),
    ...(typeof candidate.switchWorkflowRunId === 'string'
      ? { switchWorkflowRunId: candidate.switchWorkflowRunId }
      : {}),
    ...(typeof candidate.switchedAt === 'string'
      ? { switchedAt: candidate.switchedAt }
      : {}),
  };
};

export const isProductionDeploymentCandidateDue = ({
  candidate,
  now,
}: {
  candidate: ProductionDeploymentCandidate;
  now: DateTime;
}): boolean =>
  candidate.status === 'ready' &&
  hasReachedSundayMidnightForWorkflow({
    now,
    workflowStartedAt: candidate.startedAt,
  });

export const validateProductionDeploymentCandidateForSwitch = ({
  candidate,
  currentDeployingColor,
  expectedWorkflowRunId,
  now,
  overrideTimeWindow,
}: {
  candidate: ProductionDeploymentCandidate;
  currentDeployingColor: string;
  expectedWorkflowRunId: string;
  now: DateTime;
  overrideTimeWindow: boolean;
}): ProductionDeploymentCandidate => {
  if (candidate.status !== 'ready') {
    throw new Error(
      `Production deployment candidate ${candidate.workflowRunId} is ${candidate.status}, not ready`,
    );
  }

  if (candidate.workflowRunId !== expectedWorkflowRunId) {
    throw new Error(
      `Production deployment candidate ${expectedWorkflowRunId} is no longer current`,
    );
  }

  if (candidate.deployingColor !== currentDeployingColor) {
    throw new Error(
      `Production deployment candidate targets ${candidate.deployingColor}, but the current deploying color is ${currentDeployingColor}`,
    );
  }

  if (
    !overrideTimeWindow &&
    !hasReachedSundayMidnightForWorkflow({
      now,
      workflowStartedAt: candidate.startedAt,
    })
  ) {
    throw new Error(
      'Production color switch is blocked until the Sunday midnight Eastern boundary',
    );
  }

  return candidate;
};
