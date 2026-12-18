import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { PRODUCTION_ENVIRONMENT_CODE } from '../github-actions/deployment-environment.helpers';

const SCRIPT_PATH = path.join(__dirname, 'delete-alpha-and-beta-clusters.sh');
const REPOSITORY_ROOT = path.resolve(__dirname, '../..');

describe('delete-alpha-and-beta-clusters.sh', () => {
  it('refuses to delete alpha and beta clusters in production', () => {
    const result = spawnSync('bash', [SCRIPT_PATH], {
      cwd: REPOSITORY_ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        AWS_ACCESS_KEY_ID: 'test-access-key',
        AWS_ACCOUNT_ID: '123456789012',
        AWS_SECRET_ACCESS_KEY: 'test-secret-key',
        CI: 'true',
        ENV: PRODUCTION_ENVIRONMENT_CODE,
      },
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      'This script is for lower environments only',
    );
  });
});
