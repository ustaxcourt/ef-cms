import jwt from 'jsonwebtoken';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';

const GITHUB_API_URL = 'https://api.github.com';
const GITHUB_API_VERSION = '2022-11-28';

export type GithubAppCredentials = {
  clientId: string;
  privateKey: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const parseGithubAppCredentials = (
  secretValue: string,
): GithubAppCredentials => {
  let parsedSecret: unknown;

  try {
    parsedSecret = JSON.parse(secretValue);
  } catch {
    throw new Error('GitHub App credentials secret is not valid JSON');
  }

  if (
    !isRecord(parsedSecret) ||
    typeof parsedSecret.clientId !== 'string' ||
    !parsedSecret.clientId ||
    typeof parsedSecret.privateKey !== 'string' ||
    !parsedSecret.privateKey
  ) {
    throw new Error(
      'GitHub App credentials secret must contain a client ID and private key',
    );
  }

  return {
    clientId: parsedSecret.clientId,
    privateKey: parsedSecret.privateKey,
  };
};

export const createGithubAppInstallationToken = async ({
  clientId,
  fetchFunction = fetch,
  nowInMilliseconds = getCurrentDateTimeInMillis(),
  privateKey,
  repository,
}: {
  clientId: string;
  fetchFunction?: typeof fetch;
  nowInMilliseconds?: number;
  privateKey: string;
  repository: string;
}): Promise<string> => {
  const [owner, repositoryName, ...extraSegments] = repository.split('/');

  if (!owner || !repositoryName || extraSegments.length > 0) {
    throw new Error(`Invalid GitHub repository identifier: ${repository}`);
  }

  const nowInSeconds = Math.floor(nowInMilliseconds / 1000);
  const appJwt = jwt.sign(
    {
      exp: nowInSeconds + 9 * 60,
      iat: nowInSeconds - 60,
      iss: clientId,
    },
    privateKey,
    { algorithm: 'RS256' },
  );
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${appJwt}`,
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
  };
  const repositoryPath = `${encodeURIComponent(owner)}/${encodeURIComponent(repositoryName)}`;

  const installationResponse = await fetchFunction(
    `${GITHUB_API_URL}/repos/${repositoryPath}/installation`,
    { headers },
  );

  if (!installationResponse.ok) {
    throw new Error(
      `GitHub App installation lookup failed (${installationResponse.status}) for ${repository}`,
    );
  }

  const installation: unknown = await installationResponse.json();
  if (
    !isRecord(installation) ||
    typeof installation.id !== 'number' ||
    !Number.isSafeInteger(installation.id) ||
    installation.id < 1
  ) {
    throw new Error(
      `GitHub App installation lookup returned an invalid installation ID for ${repository}`,
    );
  }

  const tokenResponse = await fetchFunction(
    `${GITHUB_API_URL}/app/installations/${installation.id}/access_tokens`,
    {
      body: JSON.stringify({
        permissions: { actions: 'write' },
        repositories: [repositoryName],
      }),
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      method: 'POST',
    },
  );

  if (!tokenResponse.ok) {
    throw new Error(
      `GitHub App installation token request failed (${tokenResponse.status}) for ${repository}`,
    );
  }

  const tokenResult: unknown = await tokenResponse.json();
  if (
    !isRecord(tokenResult) ||
    typeof tokenResult.token !== 'string' ||
    !tokenResult.token
  ) {
    throw new Error(
      `GitHub App installation token response was invalid for ${repository}`,
    );
  }

  return tokenResult.token;
};
