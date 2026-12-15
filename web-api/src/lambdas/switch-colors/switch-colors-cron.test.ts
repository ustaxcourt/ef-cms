import { GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { getSecretString, runSwitchColorGate } from './switch-colors-cron';

const createGitHubResponse = (body: unknown, status = 200): Response =>
  new Response(status === 204 ? null : JSON.stringify(body), { status });

describe('switch-colors-cron', () => {
  const originalEnvironment = { ...process.env };

  beforeEach(() => {
    process.env.GITHUB_DEPLOYMENT_REVIEW_SECRET_ID =
      'prod-github-actions-deployment-review';
    process.env.GITHUB_ENVIRONMENT = 'prod-color-switch';
    process.env.GITHUB_REPOSITORY = 'ustaxcourt/ef-cms';
    process.env.GITHUB_WORKFLOW_FILE = 'build-and-deploy.yml';
  });

  afterEach(() => {
    process.env = { ...originalEnvironment };
  });

  it('loads the reviewer secret, checks the GitHub gate, and logs the result', async () => {
    const fetchFunction = jest
      .fn()
      .mockResolvedValueOnce(
        createGitHubResponse({
          total_count: 1,
          workflow_runs: [
            {
              id: 123,
              run_started_at: '2020-01-01T00:00:00.000Z',
              status: 'in_progress',
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        createGitHubResponse([
          {
            current_user_can_approve: true,
            environment: { id: 45, name: 'prod-color-switch' },
          },
        ]),
      )
      .mockResolvedValueOnce(createGitHubResponse({}, 204));
    const getSecretValue = jest
      .fn()
      .mockResolvedValue(JSON.stringify({ token: 'review-token' }));
    const log = jest.fn();

    await runSwitchColorGate({ fetchFunction, getSecretValue, log });

    expect(getSecretValue).toHaveBeenCalledWith(
      'prod-github-actions-deployment-review',
    );
    expect(fetchFunction).toHaveBeenNthCalledWith(
      3,
      'https://api.github.com/repos/ustaxcourt/ef-cms/actions/runs/123/pending_deployments',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(log).toHaveBeenCalledWith(
      'GitHub production deployment gate: approved=1, pending=1, waiting=0',
    );
  });

  it('fails when required GitHub workflow configuration is missing', async () => {
    delete process.env.GITHUB_WORKFLOW_FILE;
    const fetchFunction = jest.fn();

    await expect(runSwitchColorGate({ fetchFunction })).rejects.toThrow(
      'Missing required environment variable: GITHUB_WORKFLOW_FILE',
    );
    expect(fetchFunction).not.toHaveBeenCalled();
  });

  it('reads the Secrets Manager string and rejects a missing value', async () => {
    const secretValueReader = jest.fn(
      (command: GetSecretValueCommand): Promise<{ SecretString: string }> => {
        expect(command.input.SecretId).toBe(
          'prod-github-actions-deployment-review',
        );
        return Promise.resolve({
          SecretString: JSON.stringify({ token: 'review-token' }),
        });
      },
    );

    await expect(
      getSecretString({
        secretId: 'prod-github-actions-deployment-review',
        secretValueReader,
      }),
    ).resolves.toBe(JSON.stringify({ token: 'review-token' }));

    await expect(
      getSecretString({
        secretId: 'prod-github-actions-deployment-review',
        secretValueReader: () => Promise.resolve({ SecretString: undefined }),
      }),
    ).rejects.toThrow(
      'GitHub deployment review secret prod-github-actions-deployment-review has no SecretString',
    );
  });
});
