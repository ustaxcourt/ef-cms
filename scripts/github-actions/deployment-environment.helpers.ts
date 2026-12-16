const ENVIRONMENT_CODE_TO_GITHUB_ENVIRONMENT: Record<string, string> = {
  dev: 'develop',
  exp1: 'experimental1',
  exp2: 'experimental2',
  exp3: 'experimental3',
  exp4: 'experimental4',
  exp5: 'experimental5',
  exp6: 'experimental6',
  exp7: 'experimental7',
  exp8: 'experimental8',
  exp9: 'experimental9',
  irs: 'irs',
  mig: 'migration',
  prod: 'prod',
  stg: 'staging',
  ['test']: 'test',
};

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
