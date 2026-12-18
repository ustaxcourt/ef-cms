import { generateKeyPairSync } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { getJsDateFromIso } from '@shared/business/utilities/DateHandler';
import {
  createGithubAppInstallationToken,
  parseGithubAppCredentials,
} from './github-app-auth.helpers';

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });

describe('parseGithubAppCredentials', () => {
  it('parses the app client ID and private key', () => {
    expect(
      parseGithubAppCredentials(
        JSON.stringify({ clientId: 'client-id', privateKey: 'private-key' }),
      ),
    ).toEqual({
      clientId: 'client-id',
      privateKey: 'private-key',
    });
  });

  it('rejects invalid JSON and missing credential fields', () => {
    expect(() => parseGithubAppCredentials('not-json')).toThrow(
      'GitHub App credentials secret is not valid JSON',
    );

    for (const secretValue of [
      JSON.stringify(null),
      JSON.stringify('credentials'),
      JSON.stringify({ clientId: '', privateKey: 'private-key' }),
      JSON.stringify({ clientId: 'client-id', privateKey: '' }),
    ]) {
      expect(() => parseGithubAppCredentials(secretValue)).toThrow(
        'GitHub App credentials secret must contain a client ID and private key',
      );
    }
  });
});

describe('createGithubAppInstallationToken', () => {
  const keyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const privateKey = keyPair.privateKey
    .export({ format: 'pem', type: 'pkcs8' })
    .toString();
  const clientId = 'client-id';
  const repository = 'ustaxcourt/ef-cms';
  const nowInMilliseconds = getJsDateFromIso(
    '2026-03-08T05:00:00.000Z',
  ).getTime();

  it('creates a short-lived token scoped to Actions write for the repository', async () => {
    const fetchFunction = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: 123 }))
      .mockResolvedValueOnce(
        jsonResponse({ token: 'installation-token' }, 201),
      );

    await expect(
      createGithubAppInstallationToken({
        clientId,
        fetchFunction,
        nowInMilliseconds,
        privateKey,
        repository,
      }),
    ).resolves.toBe('installation-token');

    const installationRequest = fetchFunction.mock.calls[0];
    const installationHeaders = new Headers(installationRequest[1]?.headers);
    const authorization = installationHeaders.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) {
      throw new Error('Expected a GitHub App bearer token');
    }

    expect(
      jwt.verify(authorization.slice('Bearer '.length), keyPair.publicKey, {
        algorithms: ['RS256'],
        clockTimestamp: Math.floor(nowInMilliseconds / 1000),
      }),
    ).toEqual(
      expect.objectContaining({
        exp: Math.floor(nowInMilliseconds / 1000) + 9 * 60,
        iat: Math.floor(nowInMilliseconds / 1000) - 60,
        iss: clientId,
      }),
    );
    expect(fetchFunction).toHaveBeenNthCalledWith(
      1,
      'https://api.github.com/repos/ustaxcourt/ef-cms/installation',
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        }),
      }),
    );
    expect(fetchFunction).toHaveBeenNthCalledWith(
      2,
      'https://api.github.com/app/installations/123/access_tokens',
      expect.objectContaining({
        body: JSON.stringify({
          permissions: { actions: 'write' },
          repositories: ['ef-cms'],
        }),
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
        }),
        method: 'POST',
      }),
    );
  });

  it('uses the current time and global fetch when not injected', async () => {
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ id: 123 }))
      .mockResolvedValueOnce(
        jsonResponse({ token: 'installation-token' }, 201),
      );

    try {
      await expect(
        createGithubAppInstallationToken({
          clientId,
          privateKey,
          repository,
        }),
      ).resolves.toBe('installation-token');
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('rejects an invalid repository without calling GitHub', async () => {
    const fetchFunction = jest.fn();

    await expect(
      createGithubAppInstallationToken({
        clientId,
        fetchFunction,
        privateKey,
        repository: 'ef-cms',
      }),
    ).rejects.toThrow('Invalid GitHub repository identifier: ef-cms');
    expect(fetchFunction).not.toHaveBeenCalled();
  });

  it('surfaces installation lookup and invalid installation ID errors', async () => {
    await expect(
      createGithubAppInstallationToken({
        clientId,
        fetchFunction: jest.fn().mockResolvedValue(jsonResponse({}, 404)),
        privateKey,
        repository,
      }),
    ).rejects.toThrow(
      'GitHub App installation lookup failed (404) for ustaxcourt/ef-cms',
    );

    for (const installation of [{}, { id: 0 }, { id: '123' }]) {
      await expect(
        createGithubAppInstallationToken({
          clientId,
          fetchFunction: jest
            .fn()
            .mockResolvedValue(jsonResponse(installation)),
          privateKey,
          repository,
        }),
      ).rejects.toThrow(
        'GitHub App installation lookup returned an invalid installation ID for ustaxcourt/ef-cms',
      );
    }
  });

  it('surfaces token request failures and invalid token responses', async () => {
    await expect(
      createGithubAppInstallationToken({
        clientId,
        fetchFunction: jest
          .fn()
          .mockResolvedValueOnce(jsonResponse({ id: 123 }))
          .mockResolvedValueOnce(jsonResponse({}, 403)),
        privateKey,
        repository,
      }),
    ).rejects.toThrow(
      'GitHub App installation token request failed (403) for ustaxcourt/ef-cms',
    );

    for (const tokenResult of [{}, { token: '' }, { token: 123 }]) {
      await expect(
        createGithubAppInstallationToken({
          clientId,
          fetchFunction: jest
            .fn()
            .mockResolvedValueOnce(jsonResponse({ id: 123 }))
            .mockResolvedValueOnce(jsonResponse(tokenResult, 201)),
          privateKey,
          repository,
        }),
      ).rejects.toThrow(
        'GitHub App installation token response was invalid for ustaxcourt/ef-cms',
      );
    }
  });
});
