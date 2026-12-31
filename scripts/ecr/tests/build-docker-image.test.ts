import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';

jest.mock('node:child_process', () => ({
  spawnSync: jest.fn(),
}));

jest.mock('node:fs', () => ({
  existsSync: jest.fn(),
  statSync: jest.fn(),
}));

const mockSpawnSync = jest.mocked(spawnSync);
const mockExistsSync = jest.mocked(existsSync);
const mockStatSync = jest.mocked(statSync);

describe('build-docker-image', () => {
  const originalArgv = process.argv;
  const originalExitCode = process.exitCode;
  const originalAwsRegion = process.env.AWS_REGION;
  const originalWebsocketId = process.env.WEBSOCKET_API_GATEWAY_ID;

  const repositoryRoot = '/test/repository';

  const runScript = (args: string[] = []) => {
    process.argv = ['node', 'build-docker-image.ts', ...args];

    jest.isolateModules(() => {
      require('./../build-docker-image');
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();

    process.exitCode = 0;

    mockSpawnSync.mockImplementation((command: string) => {
      if (command === 'git') {
        return {
          status: 0,
          stdout: `${repositoryRoot}\n`,
        } as ReturnType<typeof spawnSync>;
      }

      return {
        status: 0,
        stdout: '',
      } as ReturnType<typeof spawnSync>;
    });

    mockExistsSync.mockReturnValue(true);

    mockStatSync.mockReturnValue({
      isDirectory: () => true,
    } as ReturnType<typeof statSync>);

    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.argv = originalArgv;
    process.exitCode = originalExitCode;

    if (originalAwsRegion === undefined) {
      delete process.env.AWS_REGION;
    } else {
      process.env.AWS_REGION = originalAwsRegion;
    }

    if (originalWebsocketId === undefined) {
      delete process.env.WEBSOCKET_API_GATEWAY_ID;
    } else {
      process.env.WEBSOCKET_API_GATEWAY_ID = originalWebsocketId;
    }

    jest.restoreAllMocks();
  });

  describe('argument parsing', () => {
    it('builds all images by default', () => {
      runScript();

      const dockerCalls = mockSpawnSync.mock.calls.filter(
        ([command]) => command === 'docker',
      );

      expect(dockerCalls).toHaveLength(3);
      expect(process.exitCode).toBe(0);
    });

    it('accepts a positional image argument', () => {
      runScript(['batch']);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        expect.arrayContaining(['-t', 'docket-entry-zipper:local']),
        expect.any(Object),
      );
    });

    it('accepts --image, --context, and --tag', () => {
      runScript([
        '--image',
        'batch',
        '--context',
        repositoryRoot,
        '--tag',
        'test',
      ]);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        expect.arrayContaining(['-t', 'docket-entry-zipper:test']),
        expect.any(Object),
      );
    });

    it.each(['--image', '--context', '--tag'])(
      'rejects a missing value for %s',
      argument => {
        runScript([argument]);

        expect(process.exitCode).toBe(1);
        expect(console.error).toHaveBeenCalledWith(
          `Missing value for ${argument}`,
        );
      },
    );

    it('rejects an unknown argument', () => {
      runScript(['--unknown']);

      expect(process.exitCode).toBe(1);
      expect(console.error).toHaveBeenCalledWith('Unknown argument: --unknown');
    });

    it('rejects an invalid image type', () => {
      runScript(['--image', 'invalid']);

      expect(process.exitCode).toBe(1);
      expect(console.error).toHaveBeenCalledWith('Invalid image type: invalid');
    });

    it('rejects a missing build context', () => {
      mockExistsSync.mockReturnValue(false);

      runScript(['--image', 'batch']);

      expect(process.exitCode).toBe(1);
      expect(console.error).toHaveBeenCalledWith(
        `Build context does not exist: ${repositoryRoot}`,
      );
    });

    it('rejects a context that is not a directory', () => {
      mockStatSync.mockReturnValue({
        isDirectory: () => false,
      } as ReturnType<typeof statSync>);

      runScript(['--image', 'batch']);

      expect(process.exitCode).toBe(1);
    });

    it('rejects an empty Docker image tag', () => {
      runScript(['--tag', '']);

      expect(process.exitCode).toBe(1);
    });
  });

  describe('Docker image builds', () => {
    it('builds the CI image', () => {
      runScript(['--image', 'ci']);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        [
          'build',
          '--platform',
          'linux/amd64',
          '--no-cache',
          '-t',
          'ef-cms-us-east-1:local',
          '-f',
          `${repositoryRoot}/Dockerfile`,
          repositoryRoot,
        ],
        expect.any(Object),
      );
    });

    it('builds the Puppeteer image', () => {
      runScript(['--image', 'puppeteer']);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        expect.arrayContaining(['-t', 'dawson-puppeteer:local']),
        expect.any(Object),
      );
    });

    it('builds the Batch image', () => {
      runScript(['--image', 'batch']);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        expect.arrayContaining([
          '--platform',
          'linux/amd64',
          '--no-cache',
          '-t',
          'docket-entry-zipper:local',
        ]),
        expect.any(Object),
      );
    });

    it('passes AWS build arguments to Docker', () => {
      process.env.AWS_REGION = 'us-west-2';
      process.env.WEBSOCKET_API_GATEWAY_ID = 'test-api';

      runScript(['--image', 'batch']);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        expect.arrayContaining([
          'AWS_REGION=us-west-2',
          'WEBSOCKET_API_GATEWAY_ID=test-api',
        ]),
        expect.any(Object),
      );
    });

    it('uses default AWS build arguments', () => {
      delete process.env.AWS_REGION;
      delete process.env.WEBSOCKET_API_GATEWAY_ID;

      runScript(['--image', 'batch']);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        expect.arrayContaining([
          'AWS_REGION=us-east-1',
          'WEBSOCKET_API_GATEWAY_ID=',
        ]),
        expect.any(Object),
      );
    });

    it('handles Docker build failures', () => {
      mockSpawnSync.mockImplementation(command => {
        if (command === 'git') {
          return {
            status: 0,
            stdout: `${repositoryRoot}\n`,
          } as ReturnType<typeof spawnSync>;
        }

        return {
          status: 1,
        } as ReturnType<typeof spawnSync>;
      });

      runScript(['--image', 'batch']);

      expect(process.exitCode).toBe(1);
      expect(console.error).toHaveBeenCalledWith(
        'docker failed with exit code 1',
      );
    });

    it('handles Docker execution errors', () => {
      mockSpawnSync.mockImplementation(command => {
        if (command === 'git') {
          return {
            status: 0,
            stdout: `${repositoryRoot}\n`,
          } as ReturnType<typeof spawnSync>;
        }

        return {
          error: new Error('Docker unavailable'),
          status: null,
        } as ReturnType<typeof spawnSync>;
      });

      runScript(['--image', 'batch']);

      expect(process.exitCode).toBe(1);
      expect(console.error).toHaveBeenCalledWith('Docker unavailable');
    });
  });

  describe('repository detection', () => {
    it('handles Git failures', () => {
      mockSpawnSync.mockReturnValue({
        status: 1,
      } as ReturnType<typeof spawnSync>);

      runScript(['--image', 'batch']);

      expect(process.exitCode).toBe(1);
      expect(console.error).toHaveBeenCalledWith(
        'Unable to determine repository root',
      );
    });

    it('handles Git execution errors', () => {
      mockSpawnSync.mockReturnValue({
        error: new Error('Git unavailable'),
        status: null,
      } as ReturnType<typeof spawnSync>);

      runScript(['--image', 'batch']);

      expect(process.exitCode).toBe(1);
      expect(console.error).toHaveBeenCalledWith(
        'Unable to determine repository root',
      );
    });
  });
});
