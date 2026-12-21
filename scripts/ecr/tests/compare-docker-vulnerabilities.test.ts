import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

describe('Docker vulnerability comparison', () => {
  const root = resolve(__dirname, '../../..');

  const script = resolve(root, 'scripts/ecr/compare-docker-vulnerabilities.ts');

  const runScript = (args: string[]) =>
    spawnSync(
      process.execPath,
      [
        require.resolve('ts-node/dist/bin.js'),
        '--transpile-only',
        script,
        ...args,
      ],
      {
        cwd: root,
        encoding: 'utf8',
        timeout: 60000,
      },
    );

  it('displays usage information', () => {
    const result = runScript(['--help']);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage: compare-docker-vulnerabilities.ts');
  });

  it('requires a baseline image', () => {
    const result = runScript(['--candidate', 'candidate:test']);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(
      'Both --baseline and --candidate are required',
    );
  });

  it('requires a candidate image', () => {
    const result = runScript(['--baseline', 'baseline:test']);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(
      'Both --baseline and --candidate are required',
    );
  });

  it('rejects unknown arguments', () => {
    const result = runScript(['--invalid']);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Unknown argument: --invalid');
  });

  it('rejects missing argument values', () => {
    const result = runScript(['--baseline']);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Missing value for --baseline');
  });
});
