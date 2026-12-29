#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import {
  LOCAL_ENVIRONMENT_CODE,
  LOWER_DEPLOYMENT_ENVIRONMENT_CODES,
} from './deployment-environment.helpers';
import { validateProductionSwitchCandidate } from './validate-production-switch-candidate.helpers';

const scriptConfig: ScriptConfig = {
  description:
    'Validate and claim a production deployment candidate for switching.',
  environment: {
    parameterName: 'DEPLOYMENT_CANDIDATE_PARAMETER_NAME',
    workflowRunId: 'DEPLOYMENT_RUN_ID',
    currentDeployingColor: 'DEPLOYING_COLOR',
    overrideTimeWindow: 'OVERRIDE_TIME_WINDOW',
    switchWorkflowRunId: 'GITHUB_RUN_ID',
  },
  preventExecutionAgainst: [
    LOCAL_ENVIRONMENT_CODE,
    ...LOWER_DEPLOYMENT_ENVIRONMENT_CODES,
  ],
  requireActiveAwsSession: true,
};

const {
  currentDeployingColor,
  overrideTimeWindow,
  parameterName,
  switchWorkflowRunId,
  workflowRunId,
} = parseArgsAndEnvVars(scriptConfig) as {
  currentDeployingColor: string;
  overrideTimeWindow: string;
  parameterName: string;
  switchWorkflowRunId: string;
  workflowRunId: string;
};

void validateProductionSwitchCandidate({
  currentDeployingColor,
  overrideTimeWindow,
  parameterName,
  switchWorkflowRunId,
  workflowRunId,
});
