import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import type { DateTime } from 'luxon';
import { getDawsonLogger } from '@web-api/utilities/logger/getDawsonLogger';
import { dispatchReadyProductionCandidate } from './switch-colors-cron.helpers';

const logger = getDawsonLogger();

type SwitchColorDispatcherDependencies = {
  candidateParameterName: string;
  fetchFunction?: typeof fetch;
  getCandidateValue: (parameterName: string) => Promise<string | undefined>;
  getSecretValue: (secretId: string) => Promise<string>;
  now?: DateTime;
  repository: string;
  secretId: string;
  workflowFileName: string;
};

type SwitchColorHandlerDependencies = {
  fetchFunction?: typeof fetch;
  createSecretsManagerClient?: (
    region: string,
  ) => Pick<SecretsManagerClient, 'send'>;
  createSsmClient?: (region: string) => Pick<SSMClient, 'send'>;
  now?: DateTime;
};

export const createSecretsManagerClient = (
  region: string,
): Pick<SecretsManagerClient, 'send'> => new SecretsManagerClient({ region });

export const createSsmClient = (region: string): Pick<SSMClient, 'send'> =>
  new SSMClient({ region });

const isMissingParameterError = (error: unknown): boolean =>
  error instanceof Error && error.name === 'ParameterNotFound';

export const getCandidateParameterValue = async (
  ssmClient: Pick<SSMClient, 'send'>,
  parameterName: string,
): Promise<string | undefined> => {
  try {
    const response = await ssmClient.send(
      new GetParameterCommand({
        Name: parameterName,
        WithDecryption: true,
      }),
    );
    return response.Parameter?.Value;
  } catch (error) {
    if (isMissingParameterError(error)) {
      return undefined;
    }

    throw error;
  }
};

export const getDispatchSecretValue = async (
  secretsManagerClient: Pick<SecretsManagerClient, 'send'>,
  secretId: string,
): Promise<string> => {
  const response = await secretsManagerClient.send(
    new GetSecretValueCommand({ SecretId: secretId }),
  );
  if (!response.SecretString) {
    throw new Error(`GitHub Actions dispatch secret ${secretId} is empty`);
  }
  return response.SecretString;
};

export const runSwitchColorDispatcher = async ({
  candidateParameterName,
  fetchFunction,
  getCandidateValue: readCandidateValue,
  getSecretValue: readSecretValue,
  now,
  repository,
  secretId,
  workflowFileName,
}: SwitchColorDispatcherDependencies): Promise<void> => {
  const candidateValue = await readCandidateValue(candidateParameterName);
  const result = await dispatchReadyProductionCandidate({
    candidateValue,
    fetchFunction,
    getSecretValue: readSecretValue,
    now,
    repository,
    secretId,
    workflowFileName,
  });

  logger.info('Production switch workflow evaluation completed', {
    status: result.status,
    workflowRunId: result.workflowRunId,
  });
};

export const createSwitchColorHandler =
  ({
    createSecretsManagerClient:
      makeSecretsManagerClient = createSecretsManagerClient,
    createSsmClient: makeSsmClient = createSsmClient,
    fetchFunction,
    now,
  }: SwitchColorHandlerDependencies = {}): (() => Promise<void>) =>
  async (): Promise<void> => {
    const candidateParameterName = process.env.CANDIDATE_PARAMETER_NAME;
    const secretId = process.env.GITHUB_ACTIONS_DISPATCH_SECRET_ID;
    const repository = process.env.GITHUB_REPOSITORY;
    const workflowFileName = process.env.SWITCH_WORKFLOW_FILE;

    if (
      !candidateParameterName ||
      !secretId ||
      !repository ||
      !workflowFileName
    ) {
      throw new Error(
        'CANDIDATE_PARAMETER_NAME, GITHUB_ACTIONS_DISPATCH_SECRET_ID, GITHUB_REPOSITORY, and SWITCH_WORKFLOW_FILE are required',
      );
    }

    const region = process.env.AWS_REGION || 'us-east-1';
    const ssmClient = makeSsmClient(region);
    const secretsManagerClient = makeSecretsManagerClient(region);

    await runSwitchColorDispatcher({
      candidateParameterName,
      fetchFunction,
      getCandidateValue: parameterName =>
        getCandidateParameterValue(ssmClient, parameterName),
      getSecretValue: secretName =>
        getDispatchSecretValue(secretsManagerClient, secretName),
      repository,
      secretId,
      workflowFileName,
      now,
    });
  };

export const handler = createSwitchColorHandler();
