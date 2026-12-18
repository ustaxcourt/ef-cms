import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  type DawsonDeploymentEnvironment,
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS,
} from '../github-actions/deployment-environment.helpers';

const SCRIPT_PATH = path.join(__dirname, 'env-for-circle.sh');

describe('env-for-circle.sh', () => {
  let workingDirectory: string;

  beforeEach(() => {
    workingDirectory = mkdtempSync(path.join(tmpdir(), 'env-for-circle-'));
    const scriptsDirectory = path.join(workingDirectory, 'scripts', 'env');
    mkdirSync(scriptsDirectory, { recursive: true });
    writeFileSync(
      path.join(scriptsDirectory, 'prepare-deployment-environment.sh'),
      '#!/usr/bin/env bash\nprintf "%s" "$ENV"\n',
      { mode: 0o755 },
    );
  });

  afterEach(() => {
    rmSync(workingDirectory, { force: true, recursive: true });
  });

  it.each(SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS)(
    'maps Circle branch $branch to environment $code',
    (environment: DawsonDeploymentEnvironment) => {
      const result = spawnSync('bash', [SCRIPT_PATH], {
        cwd: workingDirectory,
        encoding: 'utf8',
        env: {
          ...process.env,
          CIRCLE_BRANCH: environment.branch,
        },
      });

      expect(result.status).toBe(0);
      expect(result.stdout).toBe(environment.code);
    },
  );

  it('rejects branches that are not configured deployment environments', () => {
    const result = spawnSync('bash', [SCRIPT_PATH], {
      cwd: workingDirectory,
      encoding: 'utf8',
      env: {
        ...process.env,
        CIRCLE_BRANCH: 'feature-branch',
      },
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "ERROR - Unknown Circle Branch: 'feature-branch'",
    );
  });
});
