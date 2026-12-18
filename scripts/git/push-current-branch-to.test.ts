import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  type DawsonDeploymentEnvironment,
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS,
} from '../github-actions/deployment-environment.helpers';

const SCRIPT_PATH = path.join(__dirname, 'push-current-branch-to.sh');
const UNPROTECTED_LOWER_ENVIRONMENTS =
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
    ({ forcePushProtected, isProduction }) =>
      !forcePushProtected && !isProduction,
  );

describe('push-current-branch-to.sh', () => {
  let workDir: string;
  let githubActionLogPath: string;

  beforeEach(() => {
    workDir = mkdtempSync(path.join(tmpdir(), 'push-current-branch-to-'));
    githubActionLogPath = path.join(workDir, 'github-action.log');
    const binDirectory = path.join(workDir, 'bin');
    mkdirSync(binDirectory, { recursive: true });

    writeFileSync(
      path.join(binDirectory, 'git'),
      `#!/usr/bin/env bash
set -e
case "$1" in
  branch) printf '%s\\n' source ;;
  rev-parse) printf '%s\\n' revision ;;
  *) ;;
esac
`,
      { mode: 0o755 },
    );
    writeFileSync(
      path.join(binDirectory, 'gh'),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" > "$GITHUB_ACTION_LOG"
`,
      { mode: 0o755 },
    );
  });

  afterEach(() => {
    rmSync(workDir, { force: true, recursive: true });
  });

  const runPushScript = (targetBranch: string): ReturnType<typeof spawnSync> =>
    spawnSync('bash', [SCRIPT_PATH, targetBranch, '--trigger'], {
      cwd: workDir,
      encoding: 'utf8',
      env: {
        ...process.env,
        GITHUB_ACTION_LOG: githubActionLogPath,
        PATH: `${path.join(workDir, 'bin')}:${process.env.PATH ?? ''}`,
      },
    });

  it.each(UNPROTECTED_LOWER_ENVIRONMENTS)(
    'dispatches the unified workflow to supported lower environment $code',
    (environment: DawsonDeploymentEnvironment) => {
      const result = runPushScript(environment.code);

      expect(result.status).toBe(0);
      expect(readFileSync(githubActionLogPath, 'utf8')).toBe(
        `workflow run build-and-deploy.yml --repo ustaxcourt/ef-cms --ref ${environment.branch}\n`,
      );
    },
  );

  it.each(
    SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
      ({ forcePushProtected }) => forcePushProtected,
    ),
  )(
    'protects shorthand $code from force-pushing to $branch',
    (environment: DawsonDeploymentEnvironment) => {
      const result = runPushScript(environment.code);

      expect(result.status).toBe(1);
      expect(result.stdout).toContain(
        `Unable to force push to ${environment.branch}`,
      );
    },
  );

  it('rejects a branch outside the lower deployment allowlist', () => {
    const result = runPushScript('feature-branch');

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      'Branch feature-branch is not a supported lower deployment target',
    );
    expect(() => readFileSync(githubActionLogPath, 'utf8')).toThrow();
  });
});
