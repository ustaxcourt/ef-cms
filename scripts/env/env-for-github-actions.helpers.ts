import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getDawsonEnvironmentCodeFromGitHubEnvironment } from '../github-actions/deployment-environment.helpers';
import { writeGitHubEnvironment } from './write-github-env.helpers';

export type GitHubActionsContext = {
  githubEnvironmentFile: string;
  branchName: string;
};

export const filterStaticAwsCredentials = (bashEnvironment: string): string => {
  if (!bashEnvironment) {
    return '';
  }

  const lines = bashEnvironment.split(/\r?\n/u);
  if (bashEnvironment.endsWith('\n')) {
    lines.pop();
  }

  return lines
    .filter(
      line =>
        !/^export AWS_(?:ACCESS_KEY_ID|SECRET_ACCESS_KEY|SESSION_TOKEN|SECURITY_TOKEN)=/u.test(
          line,
        ),
    )
    .map(line => `${line}\n`)
    .join('');
};

export const parseNulDelimitedEnvironment = (
  environmentOutput: Buffer,
): NodeJS.ProcessEnv => {
  const environment: NodeJS.ProcessEnv = {};
  const entries = environmentOutput.toString('utf8').split('\0');

  for (const entry of entries) {
    if (!entry) {
      continue;
    }

    const separatorIndex = entry.indexOf('=');
    if (separatorIndex < 1) {
      throw new Error('Invalid environment output from bash');
    }

    environment[entry.slice(0, separatorIndex)] = entry.slice(
      separatorIndex + 1,
    );
  }

  return environment;
};

export const getAwsAccountId = (commandOutput: string): string => {
  const accountId = commandOutput.trim();
  if (!accountId) {
    throw new Error('aws sts get-caller-identity returned an empty account ID');
  }

  return accountId;
};

export type LoadGitHubActionsEnvironmentOptions = GitHubActionsContext & {
  environment?: NodeJS.ProcessEnv;
  workingDirectory?: string;
};

export const loadGitHubActionsEnvironment = ({
  branchName,
  environment = process.env,
  githubEnvironmentFile,
  workingDirectory = process.cwd(),
}: LoadGitHubActionsEnvironmentOptions): void => {
  const environmentCode =
    getDawsonEnvironmentCodeFromGitHubEnvironment(branchName);
  const temporaryDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), 'dawson-github-actions-env-'),
  );
  const bashEnvironmentPath = path.join(temporaryDirectory, 'bash-environment');
  const filteredBashEnvironmentPath = path.join(
    temporaryDirectory,
    'filtered-bash-environment',
  );
  const environmentForSetup: NodeJS.ProcessEnv = {
    ...environment,
    BASH_ENV: bashEnvironmentPath,
    ENV: environmentCode,
    GITHUB_ENV: githubEnvironmentFile,
  };

  try {
    fs.writeFileSync(bashEnvironmentPath, '');
    execFileSync(
      'bash',
      [
        path.join(
          workingDirectory,
          'scripts/env/prepare-deployment-environment.sh',
        ),
      ],
      {
        cwd: workingDirectory,
        env: environmentForSetup,
        stdio: 'inherit',
      },
    );

    const bashEnvironment = fs.readFileSync(bashEnvironmentPath, 'utf8');
    fs.writeFileSync(
      filteredBashEnvironmentPath,
      filterStaticAwsCredentials(bashEnvironment),
    );

    const loadedEnvironment = parseNulDelimitedEnvironment(
      execFileSync(
        'bash',
        [
          '-c',
          'set -euo pipefail; source "$1"; env -0',
          'bash',
          filteredBashEnvironmentPath,
        ],
        {
          cwd: workingDirectory,
          env: {
            ...environmentForSetup,
            BASH_ENV: '',
          },
        },
      ),
    );
    const accountIdOutput = execFileSync(
      'aws',
      ['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text'],
      {
        cwd: workingDirectory,
        encoding: 'utf8',
        env: loadedEnvironment,
      },
    );

    writeGitHubEnvironment({
      environment: {
        ...loadedEnvironment,
        AWS_ACCOUNT_ID: getAwsAccountId(accountIdOutput),
      },
      githubEnvironmentFile,
    });
  } finally {
    try {
      fs.rmSync(path.join(workingDirectory, '.env.sh'), { force: true });
    } finally {
      fs.rmSync(temporaryDirectory, { force: true, recursive: true });
    }
  }
};
