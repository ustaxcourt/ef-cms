import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS,
  STAGING_ENVIRONMENT_BRANCH,
  TEST_ENVIRONMENT_CODE,
} from '../github-actions/deployment-environment.helpers';

const SCRIPT_PATH = path.join(__dirname, 'check-version.sh');
const REPOSITORY_ROOT = path.resolve(__dirname, '../..');
const IMAGE_SOURCE_ENVIRONMENTS =
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
    ({ canSourceEcrImage }) => canSourceEcrImage,
  );

describe('check-version.sh', () => {
  let temporaryDirectory: string;

  beforeEach(() => {
    temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'ecr-check-version-'));
    const binDirectory = path.join(temporaryDirectory, 'bin');
    mkdirSync(binDirectory, { recursive: true });

    writeFileSync(
      path.join(binDirectory, 'aws'),
      '#!/usr/bin/env bash\nexit 0\n',
      { mode: 0o755 },
    );
    writeFileSync(
      path.join(binDirectory, 'docker'),
      '#!/usr/bin/env bash\nexit 0\n',
      { mode: 0o755 },
    );
  });

  afterEach(() => {
    rmSync(temporaryDirectory, { force: true, recursive: true });
  });

  it('lists only configured ECR image source environment codes', () => {
    const quitChoice = IMAGE_SOURCE_ENVIRONMENTS.length + 2;
    const result = spawnSync('bash', [SCRIPT_PATH], {
      cwd: REPOSITORY_ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        AWS_SESSION_EXPIRATION: '2099-12-31T23:59:59+00:00',
        CI: 'false',
        ENV: TEST_ENVIRONMENT_CODE,
        PATH: `${path.join(temporaryDirectory, 'bin')}:${process.env.PATH ?? ''}`,
      },
      input: `y\n${quitChoice}\n`,
    });

    expect(result.status).toBe(0);
    const output = `${result.stdout}${result.stderr}`;
    for (const [index, environment] of IMAGE_SOURCE_ENVIRONMENTS.entries()) {
      expect(output).toContain(`${index + 1}) ${environment.code}`);
    }
    expect(output).not.toContain(STAGING_ENVIRONMENT_BRANCH);
  });
});
