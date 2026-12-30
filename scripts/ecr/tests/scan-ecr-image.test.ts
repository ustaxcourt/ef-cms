import path from 'node:path';
import { parseArgsAndEnvVars } from '../../helpers/parseArgsAndEnvVars';
import { runCommand } from '../../helpers/runCommand';

jest.mock('../../helpers/parseArgsAndEnvVars', () => ({
  parseArgsAndEnvVars: jest.fn(),
}));

jest.mock('../../helpers/runCommand', () => ({
  runCommand: jest.fn(),
}));

const mockParseArgsAndEnvVars = jest.mocked(parseArgsAndEnvVars);
const mockRunCommand = jest.mocked(runCommand);

describe('scan-ecr-image', () => {
  const config = {
    accessKeyId: 'test-access-key',
    accountId: '123456789012',
    currentColor: 'blue',
    env: 'dev',
    region: 'us-east-1',
    secretAccessKey: 'test-secret-key',
    sessionToken: 'test-session-token',
  };

  const registry = '123456789012.dkr.ecr.us-east-1.amazonaws.com';

  const baselineImage = `${registry}/docket-entry-zipper-dev-blue-us-east-1:latest`;

  const candidateImage = 'docket-entry-zipper:local';

  const outputDir = path.resolve(__dirname, '../../../.trivy-reports/batch');

  const flushPromises = () =>
    new Promise<void>(resolve => {
      setImmediate(resolve);
    });

  const executeScript = async () => {
    jest.isolateModules(() => {
      require('../scan-ecr-image');
    });

    await flushPromises();
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockParseArgsAndEnvVars.mockReturnValue(config);

    mockRunCommand.mockResolvedValue('test-password');

    jest.spyOn(console, 'log').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('parses the required AWS configuration', async () => {
    await executeScript();

    expect(mockParseArgsAndEnvVars).toHaveBeenCalledWith({
      description:
        'scan-ecr-image - Scans the docker image with the given tag from the source ECR',
      environment: {
        accessKeyId: 'AWS_ACCESS_KEY_ID',
        accountId: 'AWS_ACCOUNT_ID',
        currentColor: 'CURRENT_COLOR',
        env: 'ENV',
        region: 'REGION',
        secretAccessKey: 'AWS_SECRET_ACCESS_KEY',
        sessionToken: 'AWS_SESSION_TOKEN',
      },
      requireActiveAwsSession: true,
    });
  });

  it('retrieves the ECR login password', async () => {
    await executeScript();

    expect(mockRunCommand).toHaveBeenCalledWith(
      'aws',
      ['ecr', 'get-login-password', '--region', 'us-east-1'],
      {
        AWS_ACCESS_KEY_ID: config.accessKeyId,
        AWS_ACCOUNT_ID: config.accountId,
        AWS_REGION: config.region,
        AWS_SECRET_ACCESS_KEY: config.secretAccessKey,
        AWS_SESSION_TOKEN: config.sessionToken,
      },
    );
  });

  it('logs in to AWS ECR', async () => {
    await executeScript();

    expect(mockRunCommand).toHaveBeenCalledWith(
      'docker',
      ['login', '-u', 'AWS', '--password', 'test-password', registry],
      undefined,
      {
        captureStdout: false,
        streamStdout: true,
      },
    );
  });

  it('pulls the deployed Batch Docker image', async () => {
    await executeScript();

    expect(mockRunCommand).toHaveBeenCalledWith(
      'docker',
      ['pull', baselineImage],
      undefined,
      {
        captureStdout: false,
        streamStdout: true,
      },
    );
  });

  it('compares the baseline and candidate images', async () => {
    await executeScript();

    expect(mockRunCommand).toHaveBeenCalledWith(
      'npx',
      [
        'ts-node',
        '--transpile-only',
        'scripts/ecr/compare-docker-vulnerabilities.ts',
        '--baseline',
        baselineImage,
        '--candidate',
        candidateImage,
        '--output-dir',
        outputDir,
      ],
      undefined,
      {
        captureStdout: false,
        streamStdout: true,
      },
    );
  });

  it('executes commands in the correct order', async () => {
    await executeScript();

    expect(mockRunCommand).toHaveBeenCalledTimes(4);

    const commands = mockRunCommand.mock.calls.map(([command, args]) => ({
      command,
      action: args?.[0],
    }));

    expect(commands).toEqual([
      {
        command: 'aws',
        action: 'ecr',
      },
      {
        command: 'docker',
        action: 'login',
      },
      {
        command: 'docker',
        action: 'pull',
      },
      {
        command: 'npx',
        action: 'ts-node',
      },
    ]);
  });

  it('prints workflow progress', async () => {
    await executeScript();

    expect(console.log).toHaveBeenCalledWith('Logging in to the dev ECR...');

    expect(console.log).toHaveBeenCalledWith(
      'Pulling docker image docket-entry-zipper-dev-blue-us-east-1 from the dev ECR...',
    );

    expect(console.log).toHaveBeenCalledWith(
      'Comparing Batch Docker image vulnerabilities...',
    );
  });
});
