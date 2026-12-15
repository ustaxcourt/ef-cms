import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import type { Handler } from 'aws-lambda';
import { getDawsonLogger } from '@web-api/utilities/logger/getDawsonLogger';
import { approveGitHubEnvironmentAtSundayMidnight } from './switch-colors-cron.helpers';

type SecretValueReader = (
  command: GetSecretValueCommand,
) => Promise<{ SecretString?: string }>;

type SwitchColorGateDependencies = {
  fetchFunction?: typeof fetch;
  getSecretValue?: (secretId: string) => Promise<string>;
  log?: (message: string) => void;
};

const secretsManager = new SecretsManagerClient({ region: 'us-east-1' });

const getRequiredEnvironmentVariable = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
};

export const getSecretString = async ({
  secretId,
  secretValueReader,
}: {
  secretId: string;
  secretValueReader: SecretValueReader;
}): Promise<string> => {
  const secret = await secretValueReader(
    new GetSecretValueCommand({ SecretId: secretId }),
  );
  if (!secret.SecretString) {
    throw new Error(
      `GitHub deployment review secret ${secretId} has no SecretString`,
    );
  }

  return secret.SecretString;
};

const getSecretValueFromAws = (secretId: string): Promise<string> =>
  getSecretString({
    secretId,
    secretValueReader: command => secretsManager.send(command),
  });

export const runSwitchColorGate = async ({
  fetchFunction = fetch,
  getSecretValue = getSecretValueFromAws,
  log = message => getDawsonLogger().info(message),
}: SwitchColorGateDependencies = {}): Promise<void> => {
  const secretId = getRequiredEnvironmentVariable(
    'GITHUB_DEPLOYMENT_REVIEW_SECRET_ID',
  );
  const result = await approveGitHubEnvironmentAtSundayMidnight({
    environmentName: getRequiredEnvironmentVariable('GITHUB_ENVIRONMENT'),
    fetchFunction,
    getSecretValue,
    repository: getRequiredEnvironmentVariable('GITHUB_REPOSITORY'),
    secretId,
    workflowFileName: getRequiredEnvironmentVariable('GITHUB_WORKFLOW_FILE'),
  });

  log(
    `GitHub production deployment gate: approved=${result.approvedRunIds.length}, pending=${result.pendingRunIds.length}, waiting=${result.waitingRunIds.length}`,
  );
};

export const handler: Handler = async () => runSwitchColorGate();
