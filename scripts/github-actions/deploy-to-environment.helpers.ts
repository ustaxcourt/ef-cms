import { getGitHubActionsEnvironmentName } from './deployment-environment.helpers';

export const getDeploymentDispatchArguments = ({
  activeEnvironment,
  environment,
  githubEnvironment,
  repository,
}: {
  activeEnvironment: string;
  environment: string;
  githubEnvironment: string;
  repository: string;
}): string[] => {
  if (environment !== activeEnvironment) {
    throw new Error(
      `Requested environment "${environment}" does not match active environment "${activeEnvironment}".`,
    );
  }

  const expectedGitHubEnvironment =
    getGitHubActionsEnvironmentName(environment);

  if (githubEnvironment !== expectedGitHubEnvironment) {
    throw new Error(
      `GITHUB_ENVIRONMENT "${githubEnvironment}" does not match "${expectedGitHubEnvironment}" for ENV "${environment}".`,
    );
  }

  if (environment === 'prod') {
    throw new Error(
      'Production builds cannot be dispatched manually; merge or push to prod instead.',
    );
  }

  if (!repository.trim()) {
    throw new Error('GITHUB_REPOSITORY is required to dispatch a deployment.');
  }

  return [
    'workflow',
    'run',
    'build-and-deploy.yml',
    '--repo',
    repository,
    '--ref',
    githubEnvironment,
  ];
};
