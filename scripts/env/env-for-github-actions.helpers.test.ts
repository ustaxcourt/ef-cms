import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  filterStaticAwsCredentials,
  getAwsAccountId,
  loadGitHubActionsEnvironment,
  parseNulDelimitedEnvironment,
} from './env-for-github-actions.helpers';

const createExecutable = (filePath: string, contents: string): void => {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents, { mode: 0o755 });
};

describe('env-for-github-actions.helpers', () => {
  describe('filterStaticAwsCredentials', () => {
    it('removes only the four static AWS credential exports', () => {
      expect(
        filterStaticAwsCredentials(
          [
            'export AWS_ACCESS_KEY_ID=static-access',
            'export AWS_SECRET_ACCESS_KEY=static-secret',
            'export AWS_SESSION_TOKEN=static-session',
            'export AWS_SECURITY_TOKEN=static-security',
            'export AWS_REGION=us-east-1',
            'export ENV=jest',
          ].join('\n'),
        ),
      ).toBe('export AWS_REGION=us-east-1\nexport ENV=jest\n');
    });

    it('returns an empty result when the input contains only static credentials', () => {
      expect(
        filterStaticAwsCredentials('export AWS_ACCESS_KEY_ID=static-access\n'),
      ).toBe('');
    });

    it('preserves empty input', () => {
      expect(filterStaticAwsCredentials('')).toBe('');
    });

    it('supports CRLF input and adds a newline to a final unterminated line', () => {
      expect(
        filterStaticAwsCredentials(
          'export AWS_ACCESS_KEY_ID=static-access\r\nexport ENV=jest',
        ),
      ).toBe('export ENV=jest\n');
    });
  });

  describe('parseNulDelimitedEnvironment', () => {
    it('parses empty and equals-containing values', () => {
      expect(
        parseNulDelimitedEnvironment(Buffer.from('EMPTY=\0VALUE=left=right\0')),
      ).toEqual({
        EMPTY: '',
        VALUE: 'left=right',
      });
    });

    it('rejects malformed entries', () => {
      expect(() =>
        parseNulDelimitedEnvironment(Buffer.from('MALFORMED\0')),
      ).toThrow('Invalid environment output from bash');
    });
  });

  describe('getAwsAccountId', () => {
    it('trims the AWS account ID', () => {
      expect(getAwsAccountId(' 123456789012\n')).toBe('123456789012');
    });

    it('rejects empty AWS account output', () => {
      expect(() => getAwsAccountId(' \n')).toThrow(
        'aws sts get-caller-identity returned an empty account ID',
      );
    });
  });

  describe('loadGitHubActionsEnvironment', () => {
    const originalEnvironment = process.env;
    let originalWorkingDirectory: string;
    let workDir: string;
    let capturePath: string;
    let temporaryDirectory: string;

    beforeEach(() => {
      originalWorkingDirectory = process.cwd();
      workDir = mkdtempSync(path.join(tmpdir(), 'dawson-github-env-'));
      capturePath = path.join(workDir, 'github-env.txt');
      temporaryDirectory = path.join(workDir, 'temporary');

      mkdirSync(path.join(workDir, 'scripts', 'env'), { recursive: true });
      mkdirSync(temporaryDirectory);
      copyFileSync(
        path.join(__dirname, 'prepare-deployment-environment.sh'),
        path.join(
          workDir,
          'scripts',
          'env',
          'prepare-deployment-environment.sh',
        ),
      );
      copyFileSync(
        path.join(__dirname, 'deployment-environments.json'),
        path.join(workDir, 'scripts', 'env', 'deployment-environments.json'),
      );

      createExecutable(
        path.join(workDir, 'scripts', 'load-environment-from-secrets.sh'),
        `#!/usr/bin/env bash
set -e
if [[ "\${FAIL_ENV_LOAD:-false}" == "true" ]]; then
  exit 1
fi
cat > .env <<'ENV'
AWS_ACCESS_KEY_ID=static-access-key
AWS_SECRET_ACCESS_KEY=static-secret-key
AWS_SESSION_TOKEN=static-session-token
AWS_SECURITY_TOKEN=static-security-token
ENV=jest
printf 'ENV=%s\\n' "$ENV" >> .env
`,
      );

      const scripts = [
        ['ssm/get-source-table.sh', 'source-table'],
        ['ssm/get-current-color.sh', 'blue'],
        ['ssm/get-deploying-color.sh', 'green'],
        ['ssm/get-destination-table.sh', 'destination-table'],
        ['migration/get-migrate-flag.sh', 'false'],
        ['postgres/get-host.sh', 'postgres-host'],
        ['elasticsearch/get-source-elasticsearch.sh', 'source-search'],
      ];
      for (const [script, value] of scripts) {
        createExecutable(
          path.join(workDir, 'scripts', script),
          `#!/usr/bin/env bash\nprintf '%s\\n' '${value}'\n`,
        );
      }

      createExecutable(
        path.join(workDir, 'bin', 'aws'),
        `#!/usr/bin/env node
const args = process.argv.slice(2).join(' ');
if (args.includes('get-caller-identity')) {
  if (process.env.FAIL_AWS_ACCOUNT === 'true') {
    process.exit(1);
  }
  process.stdout.write('123456789012\\n');
} else if (args.includes('efcms-irs-')) {
  process.stdout.write('irs-user-pool\\n');
} else if (args.includes('list-user-pool-clients')) {
  process.stdout.write('client-id\\n');
} else if (args.includes('list-user-pools')) {
  process.stdout.write('user-pool\\n');
}
`,
      );

      process.chdir(workDir);
      process.env = {
        ...originalEnvironment,
        AWS_ACCESS_KEY_ID: 'oidc-access-key',
        AWS_SECRET_ACCESS_KEY: 'oidc-secret-key',
        AWS_SESSION_TOKEN: 'oidc-session-token',
        AWS_SECURITY_TOKEN: 'oidc-security-token',
        GITHUB_ACTIONS: 'true',
        GITHUB_ENV: capturePath,
        GITHUB_REF_NAME: 'jest',
        PATH: `${path.join(workDir, 'bin')}:${originalEnvironment.PATH ?? ''}`,
        TMPDIR: temporaryDirectory,
      };
    });

    afterEach(() => {
      process.chdir(originalWorkingDirectory);
      process.env = originalEnvironment;
      jest.restoreAllMocks();
      rmSync(workDir, { force: true, recursive: true });
    });

    it('loads deployment values and retains assumed AWS credentials', () => {
      const write = jest
        .spyOn(process.stdout, 'write')
        .mockImplementation(() => true);

      loadGitHubActionsEnvironment({
        branchName: 'develop',
        githubEnvironmentFile: capturePath,
      });

      const githubEnvironment = readFileSync(capturePath, 'utf8');
      expect(githubEnvironment).toContain(
        ['ENV=dev', 'AWS_ACCOUNT_ID=123456789012', 'AWS_REGION=us-east-1'].join(
          '\n',
        ),
      );
      expect(githubEnvironment).toContain('PRODUCTION_ENVIRONMENT_CODE=prod');
      expect(githubEnvironment).toContain('TEST_ENVIRONMENT_CODE=test');
      expect(githubEnvironment).not.toContain('AWS_ACCESS_KEY_ID=');
      expect(githubEnvironment).not.toContain('static-access-key');
      expect(write).toHaveBeenCalledWith('::add-mask::oidc-access-key\n');
      expect(write).toHaveBeenCalledWith('::add-mask::oidc-secret-key\n');
      expect(write).not.toHaveBeenCalledWith('::add-mask::static-access-key\n');
      expect(existsSync(path.join(workDir, '.env.sh'))).toBe(false);
      expect(
        readdirSync(temporaryDirectory).filter(name =>
          name.startsWith('dawson-github-actions-env-'),
        ),
      ).toEqual([]);
    });

    it('cleans up temporary files when loading the AWS account ID fails', () => {
      process.env.FAIL_AWS_ACCOUNT = 'true';

      expect(() =>
        loadGitHubActionsEnvironment({
          branchName: 'prod',
          githubEnvironmentFile: capturePath,
        }),
      ).toThrow();

      expect(existsSync(path.join(workDir, '.env.sh'))).toBe(false);
      expect(existsSync(capturePath)).toBe(false);
      expect(
        readdirSync(temporaryDirectory).filter(name =>
          name.startsWith('dawson-github-actions-env-'),
        ),
      ).toEqual([]);
    });

    it('cleans up temporary files when loading deployment environment fails', () => {
      process.env.FAIL_ENV_LOAD = 'true';

      expect(() =>
        loadGitHubActionsEnvironment({
          branchName: 'prod',
          githubEnvironmentFile: capturePath,
        }),
      ).toThrow();

      expect(existsSync(path.join(workDir, '.env.sh'))).toBe(false);
      expect(
        readdirSync(temporaryDirectory).filter(name =>
          name.startsWith('dawson-github-actions-env-'),
        ),
      ).toEqual([]);
    });
  });
});
