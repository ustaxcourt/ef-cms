#!/usr/bin/env -S npx ts-node --transpile-only
import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { dispatchDeploymentToEnvironment } from './deploy-to-environment.helpers';

const scriptConfig: ScriptConfig = {
  description:
    'Dispatch a lower-environment GitHub Actions deployment using the current Git repository.',
  parameters: {
    environment: {
      position: 0,
      required: true,
      type: 'string',
    },
  },
};

const { environment } = parseArgsAndEnvVars(scriptConfig) as {
  environment: string;
};

dispatchDeploymentToEnvironment({ environment });
