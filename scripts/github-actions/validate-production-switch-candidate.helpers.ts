import {
  GetParameterCommand,
  PutParameterCommand,
  SSMClient,
} from '@aws-sdk/client-ssm';
import { DateTime } from 'luxon';
import {
  parseProductionDeploymentCandidate,
  validateProductionDeploymentCandidateForSwitch,
} from './deployment-candidate.helpers';

const parseBoolean = (value: string): boolean => {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }

  throw new Error('OVERRIDE_TIME_WINDOW must be true or false');
};

export const validateProductionSwitchCandidate = async ({
  currentDeployingColor,
  now = DateTime.now(),
  overrideTimeWindow,
  parameterName,
  switchWorkflowRunId,
  workflowRunId,
}: {
  currentDeployingColor: string;
  now?: DateTime;
  overrideTimeWindow: string;
  parameterName: string;
  switchWorkflowRunId: string;
  workflowRunId: string;
}): Promise<void> => {
  const parsedOverrideTimeWindow = parseBoolean(overrideTimeWindow);
  const ssmClient = new SSMClient({ region: 'us-east-1' });
  const response = await ssmClient.send(
    new GetParameterCommand({ Name: parameterName }),
  );
  const candidateValue = response.Parameter?.Value;
  if (!candidateValue) {
    throw new Error(
      `Production deployment candidate ${parameterName} has no value`,
    );
  }

  const candidate = validateProductionDeploymentCandidateForSwitch({
    candidate: parseProductionDeploymentCandidate(candidateValue),
    currentDeployingColor,
    expectedWorkflowRunId: workflowRunId,
    now,
    overrideTimeWindow: parsedOverrideTimeWindow,
  });

  await ssmClient.send(
    new PutParameterCommand({
      Name: parameterName,
      Overwrite: true,
      Type: 'String',
      Value: JSON.stringify({
        ...candidate,
        status: 'switching',
        switchWorkflowRunId,
      }),
    }),
  );
};
