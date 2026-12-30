import supportedDeploymentEnvironments from '../env/deployment-environments.json';

export type DawsonDeploymentEnvironment = {
  branch: string;
  canSourceEcrImage?: boolean;
  code: string;
  elasticsearchInstanceType?: string;
  forcePushProtected: boolean;
  isIrs?: boolean;
  isProduction: boolean;
  isStaging?: boolean;
  isTest: boolean;
};

export const SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS: ReadonlyArray<DawsonDeploymentEnvironment> =
  supportedDeploymentEnvironments;

export const LOCAL_ENVIRONMENT_CODE = 'local';

const ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT: Record<string, string> =
  Object.fromEntries(
    SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.map(
      ({ branch, code }): [string, string] => [code, branch],
    ),
  );

export const LOWER_DEPLOYMENT_BRANCHES: string[] =
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
    ({ isProduction }) => !isProduction,
  ).map(({ branch }) => branch);

export const LOWER_DEPLOYMENT_ENVIRONMENT_CODES: string[] =
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
    ({ isProduction }) => !isProduction,
  ).map(({ code }) => code);

const productionEnvironment = SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.find(
  ({ isProduction }) => isProduction,
);

if (!productionEnvironment) {
  throw new Error('No production environment is configured');
}

export const PRODUCTION_ENVIRONMENT_BRANCH = productionEnvironment.branch;
export const PRODUCTION_ENVIRONMENT_CODE = productionEnvironment.code;

const testEnvironment = SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.find(
  ({ isTest }) => isTest,
);

if (!testEnvironment) {
  throw new Error('No test environment is configured');
}

export const TEST_ENVIRONMENT_CODE = testEnvironment.code;
export const TEST_ENVIRONMENT_BRANCH = testEnvironment.branch;

const irsEnvironment = SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.find(
  ({ isIrs }) => isIrs,
);

if (!irsEnvironment) {
  throw new Error('No IRS environment is configured');
}

export const IRS_ENVIRONMENT_CODE = irsEnvironment.code;

const stagingEnvironment = SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.find(
  ({ isStaging }) => isStaging,
);

if (!stagingEnvironment) {
  throw new Error('No staging environment is configured');
}

export const STAGING_ENVIRONMENT_BRANCH = stagingEnvironment.branch;
export const STAGING_ENVIRONMENT_CODE = stagingEnvironment.code;

export const getGitHubActionsEnvironmentName = (
  environmentCode: string,
): string => {
  if (!Object.hasOwn(ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT, environmentCode)) {
    throw new Error(
      `Unsupported DAWSON deployment environment code: ${environmentCode}`,
    );
  }

  return ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT[environmentCode];
};

export const getGitHubActionsEnvironmentNameFromParameter = (
  environment: string,
): string => {
  if (Object.hasOwn(ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT, environment)) {
    return ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT[environment];
  }

  if (
    Object.values(ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT).includes(environment)
  ) {
    return environment;
  }

  throw new Error(`Unsupported DAWSON deployment environment: ${environment}`);
};

export const getDawsonEnvironmentCodeFromGitHubEnvironment = (
  githubEnvironmentName: string,
): string => {
  const environmentEntry = Object.entries(
    ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT,
  ).find(([, name]) => name === githubEnvironmentName);

  if (!environmentEntry) {
    throw new Error(
      `Unsupported GitHub Actions deployment environment: ${githubEnvironmentName}`,
    );
  }

  return environmentEntry[0];
};
