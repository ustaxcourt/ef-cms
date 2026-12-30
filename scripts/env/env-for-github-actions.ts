#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { loadGitHubActionsEnvironment } from './env-for-github-actions.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Load the deployment environment for GitHub Actions',
  environment: {
    branchName: 'GITHUB_REF_NAME',
    githubEnvironmentFile: 'GITHUB_ENV',
  },
  requireActiveAwsSession: true,
};
const { branchName, githubEnvironmentFile } = parseArgsAndEnvVars(
  scriptConfig,
) as {
  branchName: string;
  githubEnvironmentFile: string;
};

loadGitHubActionsEnvironment({ branchName, githubEnvironmentFile });
