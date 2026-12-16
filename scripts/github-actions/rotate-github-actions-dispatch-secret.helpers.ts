import {
  CreateSecretCommand,
  PutSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import { GetCallerIdentityCommand, STSClient } from '@aws-sdk/client-sts';
import inquirer from 'inquirer';

const AWS_REGION = 'us-east-1';

export const rotateGithubActionsDispatchSecret = async ({
  secretId,
}: {
  secretId: string;
}): Promise<void> => {
  const stsClient = new STSClient({ region: AWS_REGION });
  const { Account } = await stsClient.send(new GetCallerIdentityCommand({}));

  if (!Account) {
    throw new Error('Unable to determine the AWS account ID.');
  }

  console.log(`AWS account ID: ${Account}`);

  const { confirmed } = await inquirer.prompt<{ confirmed: boolean }>([
    {
      default: false,
      message: 'Continue only if this is the production AWS account?',
      name: 'confirmed',
      type: 'confirm',
    },
  ]);

  if (!confirmed) {
    throw new Error('Cancelled.');
  }

  const { token } = await inquirer.prompt<{ token: string }>([
    {
      message: 'GitHub fine-grained Actions-write token:',
      name: 'token',
      type: 'password',
    },
  ]);

  if (!token) {
    throw new Error('The GitHub token cannot be empty.');
  }

  const secretString = JSON.stringify({ token });
  const secretsManagerClient = new SecretsManagerClient({
    region: AWS_REGION,
  });

  try {
    await secretsManagerClient.send(
      new CreateSecretCommand({
        Name: secretId,
        SecretString: secretString,
      }),
    );
    console.log(
      `Created production GitHub Actions dispatch secret: ${secretId}`,
    );
  } catch (error) {
    if (error instanceof Error && error.name === 'ResourceExistsException') {
      await secretsManagerClient.send(
        new PutSecretValueCommand({
          SecretId: secretId,
          SecretString: secretString,
        }),
      );
      console.log(
        `Updated production GitHub Actions dispatch secret: ${secretId}`,
      );
      return;
    }

    throw error;
  }
};
