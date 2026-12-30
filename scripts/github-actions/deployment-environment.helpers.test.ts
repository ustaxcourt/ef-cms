import {
  type DawsonDeploymentEnvironment,
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS,
  getDawsonEnvironmentCodeFromGitHubEnvironment,
  getGitHubActionsEnvironmentName,
  getGitHubActionsEnvironmentNameFromParameter,
} from './deployment-environment.helpers';

describe('deployment-environment.helpers', () => {
  const expectInvalidRegistryToThrow = async (
    environments: ReadonlyArray<DawsonDeploymentEnvironment>,
    expectedMessage: string,
  ): Promise<void> => {
    jest.resetModules();
    jest.doMock('../env/deployment-environments.json', () => environments);

    try {
      await expect(import('./deployment-environment.helpers')).rejects.toThrow(
        expectedMessage,
      );
    } finally {
      jest.dontMock('../env/deployment-environments.json');
      jest.resetModules();
    }
  };

  it('defines unique environment codes and branches with one production, test, and IRS environment', () => {
    const codes = SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.map(
      ({ code }) => code,
    );
    const branches = SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.map(
      ({ branch }) => branch,
    );

    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(branches).size).toBe(branches.length);
    expect(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
        ({ isProduction }) => isProduction,
      ),
    ).toHaveLength(1);
    expect(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(({ isTest }) => isTest),
    ).toHaveLength(1);
    expect(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(({ isIrs }) => isIrs),
    ).toHaveLength(1);
    expect(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
        ({ isStaging }) => isStaging,
      ),
    ).toHaveLength(1);
  });

  it('rejects a registry without a production environment', async () => {
    expect.assertions(1);
    await expectInvalidRegistryToThrow(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
        ({ isProduction }) => !isProduction,
      ),
      'No production environment is configured',
    );
  });

  it('rejects a registry without a test environment', async () => {
    expect.assertions(1);
    await expectInvalidRegistryToThrow(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(({ isTest }) => !isTest),
      'No test environment is configured',
    );
  });

  it('rejects a registry without an IRS environment', async () => {
    expect.assertions(1);
    await expectInvalidRegistryToThrow(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.map(
        ({ isIrs: _isIrs, ...environment }) => environment,
      ),
      'No IRS environment is configured',
    );
  });

  it('rejects a registry without a staging environment', async () => {
    expect.assertions(1);
    await expectInvalidRegistryToThrow(
      SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.map(
        ({ isStaging: _isStaging, ...environment }) => environment,
      ),
      'No staging environment is configured',
    );
  });

  it.each(SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS)(
    'maps shorthand $code to branch $branch',
    ({ code, branch }: DawsonDeploymentEnvironment): void => {
      expect(getGitHubActionsEnvironmentName(code)).toBe(branch);
    },
  );

  it.each(SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS)(
    'normalizes both $code and $branch to $branch',
    ({ code, branch }: DawsonDeploymentEnvironment): void => {
      expect(getGitHubActionsEnvironmentNameFromParameter(code)).toBe(branch);
      expect(getGitHubActionsEnvironmentNameFromParameter(branch)).toBe(branch);
    },
  );

  it.each(SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS)(
    'maps branch $branch back to shorthand $code',
    ({ code, branch }: DawsonDeploymentEnvironment): void => {
      expect(getDawsonEnvironmentCodeFromGitHubEnvironment(branch)).toBe(code);
    },
  );

  it('rejects unknown DAWSON environment codes', () => {
    expect(() => getGitHubActionsEnvironmentName('account')).toThrow(
      'Unsupported DAWSON deployment environment code: account',
    );
    expect(() => getGitHubActionsEnvironmentName('toString')).toThrow(
      'Unsupported DAWSON deployment environment code: toString',
    );
  });

  it('rejects unknown deployment environment parameters and branches', () => {
    expect(() =>
      getGitHubActionsEnvironmentNameFromParameter('feature-branch'),
    ).toThrow('Unsupported DAWSON deployment environment: feature-branch');
    expect(() =>
      getDawsonEnvironmentCodeFromGitHubEnvironment('feature'),
    ).toThrow('Unsupported GitHub Actions deployment environment: feature');
  });
});
