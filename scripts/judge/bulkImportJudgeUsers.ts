import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import {
  LOCAL_ENVIRONMENT_CODE,
  PRODUCTION_ENVIRONMENT_CODE,
  TEST_ENVIRONMENT_CODE,
} from '../github-actions/deployment-environment.helpers';
import { init } from './bulkImportJudgeUsers.helpers';

const scriptConfig: ScriptConfig = {
  description: 'Import judge users into the active DAWSON environment',
  preventExecutionAgainst: [
    LOCAL_ENVIRONMENT_CODE,
    PRODUCTION_ENVIRONMENT_CODE,
    TEST_ENVIRONMENT_CODE,
  ],
  requireActiveAwsSession: true,
};

parseArgsAndEnvVars(scriptConfig);

const main = async (): Promise<void> => {
  await init();
};

void main();
