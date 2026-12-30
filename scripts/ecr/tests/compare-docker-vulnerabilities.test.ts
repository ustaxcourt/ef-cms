import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

import { parseArgs, run } from '../compare-docker-vulnerabilities';

jest.mock('node:child_process', () => ({
  spawnSync: jest.fn(),
}));

jest.mock('node:fs', () => ({
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  readFileSync: jest.fn(),
  rmSync: jest.fn(),
}));

const mockSpawnSync = jest.mocked(spawnSync);
const mockExistsSync = jest.mocked(existsSync);
const mockReadFileSync = jest.mocked(readFileSync);
const mockMkdirSync = jest.mocked(mkdirSync);
const mockRmSync = jest.mocked(rmSync);

describe('Docker vulnerability comparison', () => {
  const originalArgv = process.argv;
  const originalExitCode = process.exitCode;

  const baseline = 'baseline:test';
  const candidate = 'candidate:test';

  const validArgs = ['--baseline', baseline, '--candidate', candidate];

  const validComparison = {
    counts: {
      introduced: 0,
      resolved: 0,
      remaining: 0,
    },
    introduced: [],
    resolved: [],
    remaining: [],
  };

  const mockCommandSuccess = () => {
    mockSpawnSync.mockReturnValue({
      status: 0,
      stdout: '',
      stderr: '',
      pid: 1,
      output: [],
      signal: null,
    });
  };

  const runWithArgs = (args: string[]) => {
    process.argv = ['node', 'compare-docker-vulnerabilities.ts', ...args];

    run();
  };

  beforeEach(() => {
    jest.clearAllMocks();

    process.exitCode = 0;

    mockCommandSuccess();

    mockExistsSync.mockReturnValue(true);

    mockReadFileSync.mockReturnValue(JSON.stringify(validComparison));

    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    process.argv = originalArgv;
    process.exitCode = originalExitCode;

    jest.restoreAllMocks();
  });

  describe('argument parsing', () => {
    it('displays help', () => {
      expect(parseArgs(['--help'])).toBeNull();

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('Usage: compare-docker-vulnerabilities.ts'),
      );
    });

    it('supports short help', () => {
      expect(parseArgs(['-h'])).toBeNull();
    });

    it('requires a baseline image', () => {
      expect(() => parseArgs(['--candidate', candidate])).toThrow(
        'Both --baseline and --candidate are required',
      );
    });

    it('requires a candidate image', () => {
      expect(() => parseArgs(['--baseline', baseline])).toThrow(
        'Both --baseline and --candidate are required',
      );
    });

    it('rejects unknown arguments', () => {
      expect(() => parseArgs(['--invalid'])).toThrow(
        'Unknown argument: --invalid',
      );
    });

    it('rejects missing argument values', () => {
      expect(() => parseArgs(['--baseline'])).toThrow(
        'Missing value for --baseline',
      );
    });

    it('rejects an option as an argument value', () => {
      expect(() => parseArgs(['--baseline', '--candidate'])).toThrow(
        'Missing value for --baseline',
      );
    });

    it('parses valid arguments', () => {
      expect(parseArgs(validArgs)).toEqual({
        baseline,
        candidate,
        pullBaseline: false,
        outputDir: expect.stringContaining('.trivy-reports'),
      });
    });

    it('supports pulling the baseline', () => {
      expect(parseArgs([...validArgs, '--pull-baseline'])).toEqual(
        expect.objectContaining({
          pullBaseline: true,
        }),
      );
    });

    it('supports a custom output directory', () => {
      expect(
        parseArgs([...validArgs, '--output-dir', 'custom-reports']),
      ).toEqual(
        expect.objectContaining({
          outputDir: expect.stringContaining('custom-reports'),
        }),
      );
    });
  });

  describe('workflow', () => {
    it('executes the comparison successfully', () => {
      runWithArgs(validArgs);

      expect(process.exitCode).toBe(0);

      expect(mockMkdirSync).toHaveBeenCalledWith(
        expect.stringContaining('.trivy-reports'),
        { recursive: true },
      );

      expect(mockRmSync).toHaveBeenCalledTimes(3);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'npm',
        expect.arrayContaining(['run', 'ecr:compare-sarif']),
        expect.any(Object),
      );

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('No new vulnerabilities would be introduced'),
      );
    });

    it('pulls the baseline when requested', () => {
      runWithArgs([...validArgs, '--pull-baseline']);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        'docker',
        ['pull', '--platform', 'linux/amd64', baseline],
        expect.any(Object),
      );
    });

    it('does not pull the baseline by default', () => {
      runWithArgs(validArgs);

      expect(mockSpawnSync).not.toHaveBeenCalledWith(
        'docker',
        expect.arrayContaining(['pull']),
        expect.any(Object),
      );
    });

    it('scans both images', () => {
      runWithArgs(validArgs);

      const trivyCalls = mockSpawnSync.mock.calls.filter(
        ([command, args]) => command === 'trivy' && args?.[0] === 'image',
      );

      expect(trivyCalls).toHaveLength(2);

      expect(trivyCalls[0][1]).toContain(baseline);
      expect(trivyCalls[1][1]).toContain(candidate);

      expect(trivyCalls[0][1]).not.toContain('--skip-db-update');

      expect(trivyCalls[1][1]).toContain('--skip-db-update');

      expect(trivyCalls[1][1]).toContain('--skip-java-db-update');
    });

    it('reports introduced vulnerabilities without failing', () => {
      mockReadFileSync.mockReturnValue(
        JSON.stringify({
          counts: {
            introduced: 1,
            resolved: 0,
            remaining: 0,
          },
          introduced: [
            {
              severity: 'HIGH',
              id: 'CVE-TEST-001',
              package: 'example',
              installed: '1.0.0',
              target: 'batch',
            },
          ],
          resolved: [],
          remaining: [],
        }),
      );

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(0);

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('New vulnerabilities would be introduced'),
      );

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('CVE-TEST-001'),
      );
    });

    it('reports resolved and remaining vulnerabilities', () => {
      mockReadFileSync.mockReturnValue(
        JSON.stringify({
          counts: {
            introduced: 0,
            resolved: 1,
            remaining: 1,
          },
          introduced: [],
          resolved: [
            {
              id: 'CVE-RESOLVED',
            },
          ],
          remaining: [
            {
              id: 'CVE-REMAINING',
            },
          ],
        }),
      );

      runWithArgs(validArgs);

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('CVE-RESOLVED'),
      );

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('CVE-REMAINING'),
      );
    });

    it('handles help without running commands', () => {
      runWithArgs(['--help']);

      expect(process.exitCode).toBe(0);
      expect(mockSpawnSync).not.toHaveBeenCalled();
    });
  });

  describe('operational failures', () => {
    it('handles missing prerequisites', () => {
      mockSpawnSync.mockReturnValue({
        status: 1,
        stderr: 'command failed',
      } as ReturnType<typeof spawnSync>);

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(1);

      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('failed with exit code 1'),
      );
    });

    it('handles command execution errors', () => {
      mockSpawnSync.mockReturnValue({
        status: null,
        error: new Error('Command unavailable'),
      } as ReturnType<typeof spawnSync>);

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(1);

      expect(console.error).toHaveBeenCalledWith('Command unavailable');
    });

    it('handles missing Docker images', () => {
      mockSpawnSync.mockImplementation((command, args) => {
        if (command === 'docker' && args?.[0] === 'image') {
          return {
            status: 1,
            stderr: 'Image not found',
          } as ReturnType<typeof spawnSync>;
        }

        return {
          status: 0,
          stdout: '',
          stderr: '',
        } as ReturnType<typeof spawnSync>;
      });

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(1);

      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('Image not found locally'),
      );
    });

    it('handles missing comparison reports', () => {
      mockExistsSync.mockReturnValue(false);

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(1);

      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('Comparison report not found'),
      );
    });

    it('rejects invalid comparison reports', () => {
      mockReadFileSync.mockReturnValue(JSON.stringify({ invalid: true }));

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(1);

      expect(console.error).toHaveBeenCalledWith('Invalid comparison report');
    });

    it.each(['introduced', 'resolved', 'remaining'] as const)(
      'rejects invalid %s counts',
      category => {
        mockReadFileSync.mockReturnValue(
          JSON.stringify({
            ...validComparison,
            counts: {
              ...validComparison.counts,
              [category]: 2,
            },
          }),
        );

        runWithArgs(validArgs);

        expect(process.exitCode).toBe(1);

        expect(console.error).toHaveBeenCalledWith(
          `Invalid comparison count for ${category}`,
        );
      },
    );

    it('rejects negative vulnerability counts', () => {
      mockReadFileSync.mockReturnValue(
        JSON.stringify({
          ...validComparison,
          counts: {
            ...validComparison.counts,
            introduced: -1,
          },
        }),
      );

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(1);
    });

    it('rejects non-integer vulnerability counts', () => {
      mockReadFileSync.mockReturnValue(
        JSON.stringify({
          ...validComparison,
          counts: {
            ...validComparison.counts,
            introduced: 1.5,
          },
        }),
      );

      runWithArgs(validArgs);

      expect(process.exitCode).toBe(1);
    });
  });
});
