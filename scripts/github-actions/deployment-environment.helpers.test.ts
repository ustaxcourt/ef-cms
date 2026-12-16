import {
  getDawsonEnvironmentCodeFromGitHubEnvironment,
  getGitHubActionsEnvironmentName,
} from './deployment-environment.helpers';

describe('deployment-environment.helpers', () => {
  it.each([
    ['dev', 'develop'],
    ['stg', 'staging'],
    ['exp1', 'experimental1'],
    ['exp2', 'experimental2'],
    ['exp3', 'experimental3'],
    ['exp4', 'experimental4'],
    ['exp5', 'experimental5'],
    ['exp6', 'experimental6'],
    ['exp7', 'experimental7'],
    ['exp8', 'experimental8'],
    ['exp9', 'experimental9'],
    ['irs', 'irs'],
    ['mig', 'migration'],
    ['prod', 'prod'],
    ['test', 'test'],
  ])('maps %s to the GitHub Environment %s', (environmentCode, expected) => {
    expect(getGitHubActionsEnvironmentName(environmentCode)).toBe(expected);
  });

  it.each([
    ['develop', 'dev'],
    ['staging', 'stg'],
    ['experimental1', 'exp1'],
    ['experimental2', 'exp2'],
    ['experimental3', 'exp3'],
    ['experimental4', 'exp4'],
    ['experimental5', 'exp5'],
    ['experimental6', 'exp6'],
    ['experimental7', 'exp7'],
    ['experimental8', 'exp8'],
    ['experimental9', 'exp9'],
    ['irs', 'irs'],
    ['migration', 'mig'],
    ['prod', 'prod'],
    ['test', 'test'],
  ])('maps the GitHub Environment %s to DAWSON ENV %s', (name, code) => {
    expect(getDawsonEnvironmentCodeFromGitHubEnvironment(name)).toBe(code);
  });

  it('rejects unknown DAWSON environment codes', () => {
    expect(() => getGitHubActionsEnvironmentName('account')).toThrow(
      'Unsupported DAWSON deployment environment code: account',
    );
    expect(() => getGitHubActionsEnvironmentName('toString')).toThrow(
      'Unsupported DAWSON deployment environment code: toString',
    );
  });

  it('rejects unknown GitHub Environments', () => {
    expect(() =>
      getDawsonEnvironmentCodeFromGitHubEnvironment('feature'),
    ).toThrow('Unsupported GitHub Actions deployment environment: feature');
  });
});
