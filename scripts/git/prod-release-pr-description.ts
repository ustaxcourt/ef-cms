#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { PRODUCTION_ENVIRONMENT_CODE } from '../github-actions/deployment-environment.helpers';
import { prodReleasePrDescription } from './prod-release-pr-description.helpers';

const scriptConfig: ScriptConfig = {
  description:
    'prod-release-pr-description - Generates the description for a production release pull request',
  environment: {
    env: 'ENV',
  },
  requireActiveAwsSession: true,
};

const { env } = parseArgsAndEnvVars(scriptConfig) as { env: string };
if (env !== PRODUCTION_ENVIRONMENT_CODE) {
  console.error(
    `Error: must be run from a session that is pointed to the ${PRODUCTION_ENVIRONMENT_CODE} environment`,
  );
  process.exit(1);
}

void prodReleasePrDescription();
