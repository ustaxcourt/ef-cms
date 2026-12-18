import { execFileSync } from 'node:child_process';

jest.mock('node:child_process', () => ({
  execFileSync: jest.fn(),
}));

import {
  dispatchDeploymentToEnvironment,
  getGitHubRepositoryFromRemoteUrl,
} from './deploy-to-environment.helpers';
import {
  type DawsonDeploymentEnvironment,
  LOWER_DEPLOYMENT_BRANCHES,
  PRODUCTION_ENVIRONMENT_BRANCH,
  PRODUCTION_ENVIRONMENT_CODE,
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS,
} from './deployment-environment.helpers';

const execFileSyncMock = jest.mocked(execFileSync);
const LOWER_ENVIRONMENTS = SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
  ({ isProduction }) => !isProduction,
);

describe('getGitHubRepositoryFromRemoteUrl', () => {
  it.each([
    ['git@github.com:ustaxcourt/ef-cms.git', 'ustaxcourt/ef-cms'],
    ['https://github.com/ustaxcourt/ef-cms.git', 'ustaxcourt/ef-cms'],
    ['ssh://git@github.com/ustaxcourt/ef-cms.git', 'ustaxcourt/ef-cms'],
  ])('extracts the repository from %s', (remoteUrl, repository) => {
    expect(getGitHubRepositoryFromRemoteUrl(remoteUrl)).toBe(repository);
  });

  it('rejects remotes that are not GitHub URLs', () => {
    for (const remoteUrl of [
      'not-a-url',
      'https://gitlab.com/ustaxcourt/ef-cms.git',
      'ftp://github.com/ustaxcourt/ef-cms.git',
    ]) {
      expect(() => getGitHubRepositoryFromRemoteUrl(remoteUrl)).toThrow(
        `Unsupported GitHub origin remote URL: ${remoteUrl}`,
      );
    }
  });

  it('rejects GitHub URLs that do not identify exactly one owner and repository', () => {
    for (const remoteUrl of [
      'https://github.com/owner',
      'https://github.com/owner/',
      'https://github.com/owner/repo/subdirectory',
    ]) {
      expect(() => getGitHubRepositoryFromRemoteUrl(remoteUrl)).toThrow(
        `Invalid GitHub repository path in origin remote: ${remoteUrl}`,
      );
    }
  });
});

describe('dispatchDeploymentToEnvironment', () => {
  beforeEach(() => {
    execFileSyncMock.mockReset();
  });

  it.each(LOWER_ENVIRONMENTS)(
    'dispatches environment shorthand $code and branch $branch',
    (environment: DawsonDeploymentEnvironment): void => {
      const getOriginRemoteUrl = jest
        .fn()
        .mockReturnValue('https://github.com/ustaxcourt/ef-cms.git');
      const runGitHubCli = jest.fn();

      dispatchDeploymentToEnvironment({
        environment: environment.code,
        getOriginRemoteUrl,
        runGitHubCli,
      });

      dispatchDeploymentToEnvironment({
        environment: environment.branch,
        getOriginRemoteUrl,
        runGitHubCli,
      });

      expect(getOriginRemoteUrl).toHaveBeenCalledTimes(2);
      expect(runGitHubCli).toHaveBeenNthCalledWith(1, [
        'workflow',
        'run',
        'build-and-deploy.yml',
        '--repo',
        'ustaxcourt/ef-cms',
        '--ref',
        environment.branch,
      ]);
      expect(runGitHubCli).toHaveBeenNthCalledWith(2, [
        'workflow',
        'run',
        'build-and-deploy.yml',
        '--repo',
        'ustaxcourt/ef-cms',
        '--ref',
        environment.branch,
      ]);
    },
  );

  it('uses git remote get-url origin and the GitHub CLI by default', () => {
    execFileSyncMock
      .mockReturnValueOnce('git@github.com:ustaxcourt/ef-cms.git')
      .mockReturnValueOnce('');

    const lowerEnvironment = LOWER_DEPLOYMENT_BRANCHES[0];
    if (!lowerEnvironment) {
      throw new Error('No lower deployment environment is configured');
    }

    dispatchDeploymentToEnvironment({
      environment: lowerEnvironment,
    });

    expect(execFileSyncMock).toHaveBeenNthCalledWith(
      1,
      'git',
      ['remote', 'get-url', 'origin'],
      { encoding: 'utf8' },
    );
    expect(execFileSyncMock).toHaveBeenNthCalledWith(
      2,
      'gh',
      [
        'workflow',
        'run',
        'build-and-deploy.yml',
        '--repo',
        'ustaxcourt/ef-cms',
        '--ref',
        lowerEnvironment,
      ],
      { stdio: 'inherit' },
    );
  });

  it('rejects production before reading the git remote', () => {
    const getOriginRemoteUrl = jest.fn();

    expect(() =>
      dispatchDeploymentToEnvironment({
        environment: PRODUCTION_ENVIRONMENT_CODE,
        getOriginRemoteUrl,
        runGitHubCli: jest.fn(),
      }),
    ).toThrow(
      `Production builds cannot be dispatched manually; merge or push to ${PRODUCTION_ENVIRONMENT_BRANCH} instead.`,
    );
    expect(getOriginRemoteUrl).not.toHaveBeenCalled();
  });

  it('propagates GitHub CLI failures', () => {
    const error = new Error('gh failed');

    expect(() =>
      dispatchDeploymentToEnvironment({
        environment: LOWER_DEPLOYMENT_BRANCHES[0],
        getOriginRemoteUrl: () => 'git@github.com:ustaxcourt/ef-cms.git',
        runGitHubCli: () => {
          throw error;
        },
      }),
    ).toThrow(error);
  });
});
