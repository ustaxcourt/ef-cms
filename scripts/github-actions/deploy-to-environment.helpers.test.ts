import { getDeploymentDispatchArguments } from './deploy-to-environment.helpers';

describe('getDeploymentDispatchArguments', () => {
  it('builds a GitHub CLI command for the active lower environment', () => {
    expect(
      getDeploymentDispatchArguments({
        activeEnvironment: 'dev',
        environment: 'dev',
        githubEnvironment: 'develop',
        repository: 'ustaxcourt/ef-cms',
      }),
    ).toEqual([
      'workflow',
      'run',
      'build-and-deploy.yml',
      '--repo',
      'ustaxcourt/ef-cms',
      '--ref',
      'develop',
    ]);
  });

  it('maps environment shorthands to the proper GitHub branch', () => {
    expect(
      getDeploymentDispatchArguments({
        activeEnvironment: 'exp4',
        environment: 'exp4',
        githubEnvironment: 'experimental4',
        repository: 'ustaxcourt/ef-cms',
      }),
    ).toContain('experimental4');
  });

  it('rejects a target other than the active environment', () => {
    expect(() =>
      getDeploymentDispatchArguments({
        activeEnvironment: 'exp1',
        environment: 'dev',
        githubEnvironment: 'develop',
        repository: 'ustaxcourt/ef-cms',
      }),
    ).toThrow(
      'Requested environment "dev" does not match active environment "exp1".',
    );
  });

  it('rejects an unsupported DAWSON environment shorthand', () => {
    expect(() =>
      getDeploymentDispatchArguments({
        activeEnvironment: 'unknown',
        environment: 'unknown',
        githubEnvironment: 'unknown',
        repository: 'ustaxcourt/ef-cms',
      }),
    ).toThrow('Unsupported DAWSON deployment environment code: unknown');
  });

  it('rejects a mismatched GitHub environment', () => {
    expect(() =>
      getDeploymentDispatchArguments({
        activeEnvironment: 'dev',
        environment: 'dev',
        githubEnvironment: 'staging',
        repository: 'ustaxcourt/ef-cms',
      }),
    ).toThrow(
      'GITHUB_ENVIRONMENT "staging" does not match "develop" for ENV "dev".',
    );
  });

  it('does not allow manually dispatching production builds', () => {
    expect(() =>
      getDeploymentDispatchArguments({
        activeEnvironment: 'prod',
        environment: 'prod',
        githubEnvironment: 'prod',
        repository: 'ustaxcourt/ef-cms',
      }),
    ).toThrow(
      'Production builds cannot be dispatched manually; merge or push to prod instead.',
    );
  });

  it('requires a repository name', () => {
    expect(() =>
      getDeploymentDispatchArguments({
        activeEnvironment: 'dev',
        environment: 'dev',
        githubEnvironment: 'develop',
        repository: '  ',
      }),
    ).toThrow('GITHUB_REPOSITORY is required to dispatch a deployment.');
  });
});
