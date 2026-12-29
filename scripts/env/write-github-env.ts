#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { writeGitHubEnvironment } from './write-github-env.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Write the deployment environment to GitHub Actions',
  environment: {
    githubEnvironmentFile: 'GITHUB_ENV',
  },
};
const { githubEnvironmentFile } = parseArgsAndEnvVars(scriptConfig) as {
  githubEnvironmentFile: string;
};

writeGitHubEnvironment({
  environment: process.env,
  githubEnvironmentFile,
});
