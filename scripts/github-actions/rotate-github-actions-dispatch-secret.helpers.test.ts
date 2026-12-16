import {
  CreateSecretCommand,
  PutSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import { GetCallerIdentityCommand, STSClient } from '@aws-sdk/client-sts';
import inquirer from 'inquirer';
import { mockClient } from 'aws-sdk-client-mock';
import { rotateGithubActionsDispatchSecret } from './rotate-github-actions-dispatch-secret.helpers';

const secretsManagerClient = mockClient(SecretsManagerClient);
const stsClient = mockClient(STSClient);
const promptMock = jest.spyOn(inquirer, 'prompt');

describe('rotateGithubActionsDispatchSecret', () => {
  const secretId = 'prod-github-actions-deployment-dispatch';

  beforeEach(() => {
    jest.clearAllMocks();
    secretsManagerClient.reset();
    stsClient.reset();
    promptMock.mockReset();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('creates a dispatch secret after confirming the production account', async () => {
    const token = 'ghp_test-token-with-"quotes"';
    stsClient
      .on(GetCallerIdentityCommand)
      .resolves({ Account: '123456789012' });
    promptMock
      .mockResolvedValueOnce({ confirmed: true })
      .mockResolvedValueOnce({ token });
    secretsManagerClient.on(CreateSecretCommand).resolves({});

    await rotateGithubActionsDispatchSecret({ secretId });

    expect(
      secretsManagerClient.commandCalls(CreateSecretCommand)[0].args[0].input,
    ).toEqual({
      Name: secretId,
      SecretString: JSON.stringify({ token }),
    });
    expect(promptMock).toHaveBeenNthCalledWith(
      2,
      expect.arrayContaining([
        expect.objectContaining({ type: 'password', name: 'token' }),
      ]),
    );
    expect(console.log).not.toHaveBeenCalledWith(
      expect.stringContaining(token),
    );
  });

  it('updates the secret when it already exists', async () => {
    const token = 'ghp_rotated-token';
    stsClient
      .on(GetCallerIdentityCommand)
      .resolves({ Account: '123456789012' });
    promptMock
      .mockResolvedValueOnce({ confirmed: true })
      .mockResolvedValueOnce({ token });
    secretsManagerClient.on(CreateSecretCommand).rejects(
      Object.assign(new Error('already exists'), {
        name: 'ResourceExistsException',
      }),
    );
    secretsManagerClient.on(PutSecretValueCommand).resolves({});

    await rotateGithubActionsDispatchSecret({ secretId });

    expect(
      secretsManagerClient.commandCalls(PutSecretValueCommand)[0].args[0].input,
    ).toEqual({
      SecretId: secretId,
      SecretString: JSON.stringify({ token }),
    });
  });

  it('surfaces an AWS identity response without an account ID', async () => {
    stsClient.on(GetCallerIdentityCommand).resolves({});

    await expect(
      rotateGithubActionsDispatchSecret({ secretId }),
    ).rejects.toThrow('Unable to determine the AWS account ID.');

    expect(promptMock).not.toHaveBeenCalled();
  });

  it('stops before reading a token when the account is not confirmed', async () => {
    stsClient
      .on(GetCallerIdentityCommand)
      .resolves({ Account: '123456789012' });
    promptMock.mockResolvedValueOnce({ confirmed: false });

    await expect(
      rotateGithubActionsDispatchSecret({ secretId }),
    ).rejects.toThrow('Cancelled.');

    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(secretsManagerClient.calls()).toHaveLength(0);
  });

  it('rejects an empty token without creating a secret', async () => {
    stsClient
      .on(GetCallerIdentityCommand)
      .resolves({ Account: '123456789012' });
    promptMock
      .mockResolvedValueOnce({ confirmed: true })
      .mockResolvedValueOnce({ token: '' });

    await expect(
      rotateGithubActionsDispatchSecret({ secretId }),
    ).rejects.toThrow('The GitHub token cannot be empty.');

    expect(secretsManagerClient.calls()).toHaveLength(0);
  });

  it('surfaces AWS create errors other than an existing secret', async () => {
    const error = Object.assign(new Error('access denied'), {
      name: 'AccessDeniedException',
    });
    stsClient
      .on(GetCallerIdentityCommand)
      .resolves({ Account: '123456789012' });
    promptMock
      .mockResolvedValueOnce({ confirmed: true })
      .mockResolvedValueOnce({ token: 'ghp_test-token' });
    secretsManagerClient.on(CreateSecretCommand).rejects(error);

    await expect(rotateGithubActionsDispatchSecret({ secretId })).rejects.toBe(
      error,
    );
  });

  it('surfaces other AWS create failures', async () => {
    const error = 'unexpected failure';
    stsClient
      .on(GetCallerIdentityCommand)
      .resolves({ Account: '123456789012' });
    promptMock
      .mockResolvedValueOnce({ confirmed: true })
      .mockResolvedValueOnce({ token: 'ghp_test-token' });
    secretsManagerClient.on(CreateSecretCommand).rejects(error);

    await expect(
      rotateGithubActionsDispatchSecret({ secretId }),
    ).rejects.toThrow(error);
  });

  it('surfaces errors when updating an existing secret fails', async () => {
    const error = new Error('unable to update secret');
    stsClient
      .on(GetCallerIdentityCommand)
      .resolves({ Account: '123456789012' });
    promptMock
      .mockResolvedValueOnce({ confirmed: true })
      .mockResolvedValueOnce({ token: 'ghp_rotated-token' });
    secretsManagerClient.on(CreateSecretCommand).rejects(
      Object.assign(new Error('already exists'), {
        name: 'ResourceExistsException',
      }),
    );
    secretsManagerClient.on(PutSecretValueCommand).rejects(error);

    await expect(rotateGithubActionsDispatchSecret({ secretId })).rejects.toBe(
      error,
    );
  });
});
