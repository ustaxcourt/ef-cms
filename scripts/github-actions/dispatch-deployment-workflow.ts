#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { dispatchLowerDeploymentWorkflow } from './dispatch-deployment-workflow.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Dispatch a lower-environment GitHub Actions deployment',
  environment: {
    repository: 'GITHUB_REPOSITORY',
    token: 'GITHUB_ACTIONS_DEPLOY_TOKEN',
  },
  parameters: {
    branch: {
      position: 0,
      required: true,
      type: 'string',
    },
  },
};

const { branch, repository, token } = parseArgsAndEnvVars(scriptConfig) as {
  branch: string;
  repository: string;
  token: string;
};

// eslint-disable-next-line @typescript-eslint/no-floating-promises
(async () => {
  await dispatchLowerDeploymentWorkflow({ branch, repository, token });
})();
