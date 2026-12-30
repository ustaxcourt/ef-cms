import { execFileSync } from 'node:child_process';
import {
  getGitHubActionsEnvironmentNameFromParameter,
  PRODUCTION_ENVIRONMENT_BRANCH,
} from './deployment-environment.helpers';

export const getGitHubRepositoryFromRemoteUrl = (remoteUrl: string): string => {
  const trimmedRemoteUrl = remoteUrl.trim();
  const scpRemoteMatch = /^(?:[^@/]+@)?github\.com:(.+)$/iu.exec(
    trimmedRemoteUrl,
  );
  let repositoryPath: string;

  if (scpRemoteMatch?.[1]) {
    repositoryPath = scpRemoteMatch[1];
  } else {
    let parsedRemoteUrl: URL;
    try {
      parsedRemoteUrl = new URL(trimmedRemoteUrl);
    } catch {
      throw new Error(`Unsupported GitHub origin remote URL: ${remoteUrl}`);
    }

    if (
      parsedRemoteUrl.hostname.toLowerCase() !== 'github.com' ||
      !['https:', 'ssh:', 'git:'].includes(parsedRemoteUrl.protocol)
    ) {
      throw new Error(`Unsupported GitHub origin remote URL: ${remoteUrl}`);
    }

    repositoryPath = parsedRemoteUrl.pathname;
  }

  const normalizedPath = repositoryPath
    .replace(/^\/+/u, '')
    .replace(/\/+$/u, '')
    .replace(/\.git$/iu, '');
  const repositoryParts = normalizedPath.split('/');

  if (repositoryParts.length !== 2 || repositoryParts.some(part => !part)) {
    throw new Error(
      `Invalid GitHub repository path in origin remote: ${remoteUrl}`,
    );
  }

  return normalizedPath;
};

export const dispatchDeploymentToEnvironment = ({
  environment,
  getOriginRemoteUrl = (): string =>
    execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
    }),
  runGitHubCli = (arguments_: string[]): void => {
    execFileSync('gh', arguments_, { stdio: 'inherit' });
  },
}: {
  environment: string;
  getOriginRemoteUrl?: () => string;
  runGitHubCli?: (arguments_: string[]) => void;
}): void => {
  const branch = getGitHubActionsEnvironmentNameFromParameter(environment);
  if (branch === PRODUCTION_ENVIRONMENT_BRANCH) {
    throw new Error(
      `Production builds cannot be dispatched manually; merge or push to ${PRODUCTION_ENVIRONMENT_BRANCH} instead.`,
    );
  }

  const repository = getGitHubRepositoryFromRemoteUrl(getOriginRemoteUrl());
  runGitHubCli([
    'workflow',
    'run',
    'build-and-deploy.yml',
    '--repo',
    repository,
    '--ref',
    branch,
  ]);
};
