import { spawnSync } from 'node:child_process';
import path from 'node:path';

const SCRIPT_PATH = path.join(__dirname, 'get-github-actions-environment.ts');

describe('get-github-actions-environment.ts', () => {
  const run = (environmentCode: string): ReturnType<typeof spawnSync> =>
    spawnSync(SCRIPT_PATH, [], {
      encoding: 'utf8',
      env: {
        ...process.env,
        ENV: environmentCode,
      },
    });

  it('prints the GitHub Environment for a supported DAWSON environment', () => {
    const result = run('stg');

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('staging\n');
  });

  it('fails for an unsupported DAWSON environment', () => {
    const result = run('account');

    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(
      'Unsupported DAWSON deployment environment code: account',
    );
  });
});
