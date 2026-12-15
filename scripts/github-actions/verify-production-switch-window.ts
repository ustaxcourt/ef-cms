#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { verifyProductionSwitchWindowAndWriteSummary } from './verify-production-switch-window.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Verify the production color-switch time window',
  environment: {
    repository: 'GITHUB_REPOSITORY',
    summaryPath: 'GITHUB_STEP_SUMMARY',
    token: 'GITHUB_TOKEN',
    workflowRunId: 'GITHUB_RUN_ID',
  },
};

const { repository, summaryPath, token, workflowRunId } = parseArgsAndEnvVars(
  scriptConfig,
) as {
  repository: string;
  summaryPath: string;
  token: string;
  workflowRunId: string;
};

// eslint-disable-next-line @typescript-eslint/no-floating-promises
(async () => {
  await verifyProductionSwitchWindowAndWriteSummary({
    repository,
    summaryPath,
    token,
    workflowRunId,
  });
})();
