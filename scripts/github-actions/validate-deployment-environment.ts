#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { validateDeploymentEnvironment } from './validate-deployment-environment.helpers';

const scriptConfig: ScriptConfig = {
  description:
    'Validate the AWS role configured for this deployment environment',
  environment: {
    environmentName: 'GITHUB_REF_NAME',
    roleArn: 'AWS_ROLE_ARN',
  },
};

const { environmentName, roleArn } = parseArgsAndEnvVars(scriptConfig) as {
  environmentName: string;
  roleArn: string;
};

validateDeploymentEnvironment({ environmentName, roleArn });
