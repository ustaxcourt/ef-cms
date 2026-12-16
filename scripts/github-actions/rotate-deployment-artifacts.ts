#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { rotateDeploymentArtifactsAndWriteSummary } from './rotate-deployment-artifacts.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Rotate deployment artifacts and report retained storage',
  environment: {
    branch: 'GITHUB_REF_NAME',
    currentRunId: 'GITHUB_RUN_ID',
    repository: 'GITHUB_REPOSITORY',
    summaryPath: 'GITHUB_STEP_SUMMARY',
    token: 'GITHUB_TOKEN',
  },
  parameters: {
    workflowFilename: {
      position: 0,
      required: true,
      type: 'string',
    },
  },
};

const {
  branch,
  currentRunId,
  repository,
  summaryPath,
  token,
  workflowFilename,
} = parseArgsAndEnvVars(scriptConfig) as {
  branch: string;
  currentRunId: string;
  repository: string;
  summaryPath: string;
  token: string;
  workflowFilename: string;
};

// eslint-disable-next-line @typescript-eslint/no-floating-promises
(async () => {
  await rotateDeploymentArtifactsAndWriteSummary({
    branch,
    currentRunId,
    repository,
    summaryPath,
    token,
    workflowFilename,
  });
})();
