import fs from 'node:fs';
import {
  getEnvironmentVariableNames,
  getGitHubEnvironmentVariables,
  getGitHubMaskCommands,
  getSensitiveEnvironmentVariables,
  serializeGitHubEnvironmentVariables,
  writeGitHubEnvironment,
} from './write-github-env.helpers';

describe('write-github-env.helpers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getEnvironmentVariableNames', () => {
    it('collects dotenv and derived variables without CI tokens', () => {
      const names = getEnvironmentVariableNames(
        'DB_PASSWORD="password"\n' +
          'CIRCLE_MACHINE_USER_TOKEN="circle-token"\n' +
          'CIRCLECI_API_TOKEN="circleci-token"\n' +
          'AWS_ACCESS_KEY_ID="access-key"\n' +
          'AWS_SECRET_ACCESS_KEY="secret-key"\n',
      );

      expect(names).toContain('DB_PASSWORD');
      expect(names).toContain('ENV');
      expect(names).not.toContain('CIRCLE_BRANCH');
      expect(names).not.toContain('CIRCLE_MACHINE_USER_TOKEN');
      expect(names).not.toContain('CIRCLE_PERSONAL_TOKEN');
      expect(names).not.toContain('CIRCLECI_API_TOKEN');
      expect(names).not.toContain('AWS_ACCESS_KEY_ID');
      expect(names).not.toContain('AWS_SECRET_ACCESS_KEY');
    });
  });

  describe('getGitHubEnvironmentVariables', () => {
    it('returns all required variables and rejects a missing value', () => {
      const variables = getGitHubEnvironmentVariables({
        dotenvContents: 'ENV="jest"\n',
        environment: {
          AWS_ACCOUNT_ID: '123456789012',
          AWS_REGION: 'us-east-1',
          COGNITO_CLIENT_ID: 'client',
          CURRENT_COLOR: 'blue',
          DEPLOYING_COLOR: 'green',
          DESTINATION_TABLE: 'table',
          ENV: 'jest',
          MIGRATE_FLAG: 'false',
          POSTGRES_HOST: 'postgres',
          PRODUCTION_ENVIRONMENT_CODE: 'prod',
          REGION: 'us-east-1',
          SOURCE_ELASTICSEARCH: 'source',
          SOURCE_TABLE: 'table',
          STAGE: 'jest',
          TEST_ENVIRONMENT_CODE: 'test',
          USER_POOL_ID: 'pool',
          USER_POOL_IRS_ID: 'irs-pool',
        },
      });

      expect(variables).toContainEqual({
        name: 'ENV',
        value: 'jest',
      });
      expect(() =>
        getGitHubEnvironmentVariables({
          dotenvContents: '',
          environment: {},
        }),
      ).toThrow(
        'Missing environment variable required for GitHub: AWS_ACCOUNT_ID',
      );
    });
  });

  describe('serializeGitHubEnvironmentVariables', () => {
    it('serializes single-line and multiline values using a collision-safe delimiter', () => {
      const delimiters = ['COLLISION', 'SAFE'];
      const serialized = serializeGitHubEnvironmentVariables(
        [
          { name: 'AWS_REGION', value: 'us-east-1' },
          {
            name: 'MULTILINE_VALUE',
            value: 'first\nGITHUB_ENV_COLLISION\nlast',
          },
        ],
        () => delimiters.shift() ?? 'SAFE',
      );

      expect(serialized).toBe(
        'AWS_REGION=us-east-1\n' +
          'MULTILINE_VALUE<<GITHUB_ENV_SAFE\n' +
          'first\nGITHUB_ENV_COLLISION\nlast\n' +
          'GITHUB_ENV_SAFE\n',
      );
    });

    it('rejects invalid variable names', () => {
      expect(() =>
        serializeGitHubEnvironmentVariables([
          { name: 'INVALID-NAME', value: 'x' },
        ]),
      ).toThrow('Invalid GitHub environment variable name: INVALID-NAME');
    });
  });

  describe('getGitHubMaskCommands', () => {
    it('masks sensitive values and escapes workflow-command characters', () => {
      expect(
        getGitHubMaskCommands([
          { name: 'APP_PASSWORD', value: 'one%\ntwo' },
          { name: 'APP_DOMAIN', value: 'example.gov' },
          { name: 'BYPASS_CACHE', value: 'cache' },
          { name: 'CONTACT_EMAIL', value: '' },
        ]),
      ).toEqual(['::add-mask::one%25%0Atwo']);
    });

    it('masks sensitive values even when they are excluded from GitHub environment exports', () => {
      expect(
        getGitHubMaskCommands(
          getSensitiveEnvironmentVariables({
            AWS_ACCESS_KEY_ID: 'access-key',
            CIRCLE_MACHINE_USER_TOKEN: 'circle-token',
            CONTACT_EMAIL: 'operator@example.gov',
            DEFAULT_ACCOUNT_PASS: 'account-password',
            UNUSED_TOKEN: '',
            USTC_ADMIN_PASS: 'admin-password',
          }),
        ),
      ).toEqual([
        '::add-mask::access-key',
        '::add-mask::circle-token',
        '::add-mask::operator@example.gov',
        '::add-mask::account-password',
        '::add-mask::admin-password',
      ]);
    });
  });

  describe('writeGitHubEnvironment', () => {
    it('writes deployment variables and masks sensitive values', () => {
      const environment: NodeJS.ProcessEnv = {
        APP_PASSWORD: 'password-value',
        AWS_ACCOUNT_ID: '123456789012',
        AWS_REGION: 'us-east-1',
        COGNITO_CLIENT_ID: 'client-id',
        CURRENT_COLOR: 'blue',
        DEPLOYING_COLOR: 'green',
        DESTINATION_TABLE: 'destination-table',
        ENV: 'jest',
        GITHUB_ACTIONS_DEPLOY_TOKEN: 'deployment-token',
        MIGRATE_FLAG: 'false',
        POSTGRES_HOST: 'postgres-host',
        PRODUCTION_ENVIRONMENT_CODE: 'prod',
        REGION: 'us-east-1',
        SOURCE_ELASTICSEARCH: 'source-search',
        SOURCE_TABLE: 'source-table',
        STAGE: 'jest',
        TEST_ENVIRONMENT_CODE: 'test',
        USER_POOL_ID: 'user-pool',
        USER_POOL_IRS_ID: 'irs-user-pool',
      };
      const readFileSync = jest
        .spyOn(fs, 'readFileSync')
        .mockReturnValue('APP_PASSWORD=ignored');
      const appendFileSync = jest
        .spyOn(fs, 'appendFileSync')
        .mockImplementation(() => {});
      const write = jest
        .spyOn(process.stdout, 'write')
        .mockImplementation(() => true);

      writeGitHubEnvironment({
        environment,
        githubEnvironmentFile: 'github-env.txt',
      });

      expect(readFileSync).toHaveBeenCalledWith('.env', 'utf8');
      expect(appendFileSync).toHaveBeenCalledWith(
        'github-env.txt',
        expect.stringContaining('APP_PASSWORD=password-value\n'),
      );
      expect(write).toHaveBeenCalledWith('::add-mask::password-value\n');
      expect(write).toHaveBeenCalledWith('::add-mask::deployment-token\n');
    });
  });
});
