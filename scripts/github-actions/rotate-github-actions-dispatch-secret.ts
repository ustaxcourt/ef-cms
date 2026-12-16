#!/usr/bin/env -S npx ts-node --transpile-only

import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { rotateGithubActionsDispatchSecret } from './rotate-github-actions-dispatch-secret.helpers';

const scriptConfig: ScriptConfig = {
  description:
    'rotate-github-actions-dispatch-secret - Creates or rotates the production GitHub Actions dispatch token.',
  environment: {
    secretId: 'GITHUB_ACTIONS_DISPATCH_SECRET_ID',
  },
};

const { secretId } = parseArgsAndEnvVars(scriptConfig) as {
  secretId: string;
};

void rotateGithubActionsDispatchSecret({ secretId });
