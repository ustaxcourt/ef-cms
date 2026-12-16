#!/usr/bin/env -S npx ts-node --transpile-only

import { execFileSync } from 'node:child_process';
import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { getDeploymentDispatchArguments } from './deploy-to-environment.helpers';

const scriptConfig: ScriptConfig = {
  description:
    'Dispatch a lower-environment GitHub Actions deployment for the active DAWSON environment.',
  environment: {
    activeEnvironment: 'ENV',
    githubEnvironment: 'GITHUB_ENVIRONMENT',
    repository: 'GITHUB_REPOSITORY',
  },
  parameters: {
    environment: {
      position: 0,
      required: true,
      type: 'string',
    },
  },
};

const { activeEnvironment, environment, githubEnvironment, repository } =
  parseArgsAndEnvVars(scriptConfig) as {
    activeEnvironment: string;
    environment: string;
    githubEnvironment: string;
    repository: string;
  };

const dispatchArguments = getDeploymentDispatchArguments({
  activeEnvironment,
  environment,
  githubEnvironment,
  repository,
});

execFileSync('gh', dispatchArguments, { stdio: 'inherit' });
