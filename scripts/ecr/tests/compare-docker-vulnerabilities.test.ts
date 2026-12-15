import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

describe('Docker vulnerability comparison', () => {
  it('passes the Bash regression tests', () => {
    const script = resolve(__dirname, 'test-compare-docker-vulnerabilities.sh');

    const output = execFileSync('bash', [script], {
      cwd: resolve(__dirname, '../../..'),
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 60000,
    });

    expect(output).toContain('All comparison tests passed.');
  });
});
