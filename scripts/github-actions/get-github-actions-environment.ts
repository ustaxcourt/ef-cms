#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { getGitHubActionsEnvironmentName } from './deployment-environment.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Map a DAWSON ENV shorthand to a GitHub Environment name',
  environment: {
    environmentCode: 'ENV',
  },
};
const { environmentCode } = parseArgsAndEnvVars(scriptConfig) as {
  environmentCode: string;
};

try {
  const githubEnvironmentName =
    getGitHubActionsEnvironmentName(environmentCode);
  process.stdout.write(`${githubEnvironmentName}\n`);
} catch (error) {
  // intentionally do nothing; this is sourced so we don't want to exit
}
