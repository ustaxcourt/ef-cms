#!/usr/bin/env -S npx ts-node --transpile-only

import { CognitoIdentityProvider } from '@aws-sdk/client-cognito-identity-provider';
import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { PRODUCTION_ENVIRONMENT_CODE } from '../github-actions/deployment-environment.helpers';
import { truncateAllCognitoUsers } from '../persistence/truncate-cognito.helpers';

const scriptConfig: ScriptConfig = {
  description:
    'clear-all-cognito-users - Deletes all cognito accounts in the provided user pool.',
  environment: {
    UserPoolId: 'USER_POOL_ID',
    region: 'REGION',
  },
  preventExecutionAgainst: [PRODUCTION_ENVIRONMENT_CODE],
  requireActiveAwsSession: true,
};

const { UserPoolId, region } = parseArgsAndEnvVars(scriptConfig) as {
  [k: string]: string;
};

const cognito = new CognitoIdentityProvider({ region });

// eslint-disable-next-line @typescript-eslint/no-floating-promises
(async () => {
  await truncateAllCognitoUsers({ cognito, UserPoolId });
  console.log('All users deleted.');
})();
