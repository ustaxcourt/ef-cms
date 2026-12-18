#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { PRODUCTION_ENVIRONMENT_CODE } from './deployment-environment.helpers';
import { dispatchLowerDeploymentWorkflowWithGithubApp } from './dispatch-deployment-workflow.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Dispatch a lower-environment GitHub Actions deployment',
  environment: {
    branch: 'CIRCLE_BRANCH',
    region: 'AWS_REGION',
    repository: 'GITHUB_REPOSITORY',
    secretId: 'GITHUB_ACTIONS_DISPATCH_SECRET_ID',
  },
  preventExecutionAgainst: [PRODUCTION_ENVIRONMENT_CODE],
  requireActiveAwsSession: true,
};

const { branch, region, repository, secretId } = parseArgsAndEnvVars(
  scriptConfig,
) as {
  branch: string;
  region: string;
  repository: string;
  secretId: string;
};

void dispatchLowerDeploymentWorkflowWithGithubApp({
  branch,
  region,
  repository,
  secretId,
});
