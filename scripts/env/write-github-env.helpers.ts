import fs from 'node:fs';
import { randomUUID } from 'node:crypto';

const DERIVED_ENVIRONMENT_VARIABLES: string[] = [
  'AWS_ACCOUNT_ID',
  'AWS_REGION',
  'COGNITO_CLIENT_ID',
  'CURRENT_COLOR',
  'DEPLOYING_COLOR',
  'DESTINATION_TABLE',
  'ENV',
  'MIGRATE_FLAG',
  'POSTGRES_HOST',
  'PRODUCTION_ENVIRONMENT_CODE',
  'REGION',
  'SOURCE_ELASTICSEARCH',
  'SOURCE_TABLE',
  'STAGE',
  'TEST_ENVIRONMENT_CODE',
  'USER_POOL_ID',
  'USER_POOL_IRS_ID',
];

const SENSITIVE_ENVIRONMENT_VARIABLE =
  /(?:PASSWORD|(?:^|_)PASS(?:_|$)|TOKEN|SECRET|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL|EMAIL|RECIPIENT)/iu;
const EXCLUDED_ENVIRONMENT_VARIABLES = new Set([
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'AWS_SESSION_TOKEN',
  'AWS_SECURITY_TOKEN',
]);

export type GitHubEnvironmentVariable = {
  name: string;
  value: string;
};

export const getEnvironmentVariableNames = (dotenvContents: string): string[] =>
  [
    ...new Set([
      ...dotenvContents
        .split(/\r?\n/u)
        .map(line => /^([A-Za-z_][A-Za-z0-9_]*)=/u.exec(line)?.[1])
        .filter((name): name is string => Boolean(name)),
      ...DERIVED_ENVIRONMENT_VARIABLES,
    ]),
  ].filter(
    name =>
      !EXCLUDED_ENVIRONMENT_VARIABLES.has(name) &&
      !/^CIRCLE(?:CI)?_.*(?:TOKEN|SECRET|KEY)$/u.test(name),
  );

export const getGitHubEnvironmentVariables = ({
  dotenvContents,
  environment,
}: {
  dotenvContents: string;
  environment: NodeJS.ProcessEnv;
}): GitHubEnvironmentVariable[] =>
  getEnvironmentVariableNames(dotenvContents).map(name => {
    const value = environment[name];
    if (value === undefined) {
      throw new Error(
        `Missing environment variable required for GitHub: ${name}`,
      );
    }

    return { name, value };
  });

export const serializeGitHubEnvironmentVariables = (
  variables: GitHubEnvironmentVariable[],
  createDelimiter: () => string = randomUUID,
): string =>
  variables
    .map(({ name, value }) => {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(name)) {
        throw new Error(`Invalid GitHub environment variable name: ${name}`);
      }

      if (!value.includes('\n') && !value.includes('\r')) {
        return `${name}=${value}\n`;
      }

      let delimiter = `GITHUB_ENV_${createDelimiter()}`;
      while (value.includes(delimiter)) {
        delimiter = `GITHUB_ENV_${createDelimiter()}`;
      }

      return `${name}<<${delimiter}\n${value}\n${delimiter}\n`;
    })
    .join('');

export const getGitHubMaskCommands = (
  variables: GitHubEnvironmentVariable[],
): string[] =>
  variables
    .filter(
      ({ name, value }) =>
        value.length > 0 && SENSITIVE_ENVIRONMENT_VARIABLE.test(name),
    )
    .map(({ value }) => {
      const escapedValue = value
        .replace(/%/gu, '%25')
        .replace(/\r/gu, '%0D')
        .replace(/\n/gu, '%0A');

      return `::add-mask::${escapedValue}`;
    });
export const getSensitiveEnvironmentVariables = (
  environment: NodeJS.ProcessEnv,
): GitHubEnvironmentVariable[] =>
  Object.entries(environment).flatMap(([name, value]) =>
    value && SENSITIVE_ENVIRONMENT_VARIABLE.test(name) ? [{ name, value }] : [],
  );

export const writeGitHubEnvironment = ({
  environment,
  githubEnvironmentFile,
}: {
  environment: NodeJS.ProcessEnv;
  githubEnvironmentFile: string;
}): void => {
  const dotenvContents = fs.readFileSync('.env', 'utf8');
  const variables = getGitHubEnvironmentVariables({
    dotenvContents,
    environment,
  });

  fs.appendFileSync(
    githubEnvironmentFile,
    serializeGitHubEnvironmentVariables(variables),
  );

  for (const maskCommand of getGitHubMaskCommands([
    ...variables,
    ...getSensitiveEnvironmentVariables(environment),
  ])) {
    process.stdout.write(`${maskCommand}\n`);
  }
};
