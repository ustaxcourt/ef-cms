import {
  compareDockerSarif,
  parseArgs,
} from './../compare-docker-sarif.helpers';

jest.mock('./../compare-docker-sarif.helpers', () => ({
  compareDockerSarif: jest.fn(),
  parseArgs: jest.fn(),
}));

const mockCompareDockerSarif = jest.mocked(compareDockerSarif);
const mockParseArgs = jest.mocked(parseArgs);

describe('compare-docker-sarif', () => {
  const originalArgv = process.argv;
  const originalExitCode = process.exitCode;

  const options = {
    baseline: 'baseline.sarif',
    candidate: 'candidate.sarif',
    output: 'comparison.json',
    baselineImage: 'baseline:image',
    candidateImage: 'candidate:image',
  };

  const runScript = (args: string[] = []) => {
    process.argv = ['node', 'compare-docker-sarif.ts', ...args];

    jest.isolateModules(() => {
      require('./../compare-docker-sarif.ts');
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();

    process.exitCode = 0;

    mockParseArgs.mockReturnValue(options);
    mockCompareDockerSarif.mockReturnValue(undefined);

    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.argv = originalArgv;
    process.exitCode = originalExitCode;

    jest.restoreAllMocks();
  });

  it('parses arguments and executes the SARIF comparison', () => {
    const args = [
      '--baseline',
      'baseline.sarif',
      '--candidate',
      'candidate.sarif',
      '--output',
      'comparison.json',
    ];

    runScript(args);

    expect(mockParseArgs).toHaveBeenCalledWith(args);

    expect(mockCompareDockerSarif).toHaveBeenCalledWith(options);

    expect(process.exitCode).toBe(0);
  });

  it('handles argument parsing errors', () => {
    mockParseArgs.mockImplementation(() => {
      throw new Error('Invalid Docker SARIF comparison arguments');
    });

    runScript(['--invalid']);

    expect(mockCompareDockerSarif).not.toHaveBeenCalled();

    expect(console.error).toHaveBeenCalledWith(
      'Docker SARIF comparison failed: Invalid Docker SARIF comparison arguments',
    );

    expect(process.exitCode).toBe(1);
  });

  it('handles SARIF comparison errors', () => {
    mockCompareDockerSarif.mockImplementation(() => {
      throw new Error('Missing baseline SARIF');
    });

    runScript();

    expect(mockCompareDockerSarif).toHaveBeenCalledWith(options);

    expect(console.error).toHaveBeenCalledWith(
      'Docker SARIF comparison failed: Missing baseline SARIF',
    );

    expect(process.exitCode).toBe(1);
  });

  it('handles non-Error exceptions', () => {
    mockCompareDockerSarif.mockImplementation(() => {
      throw 'Unexpected comparison failure';
    });

    runScript();

    expect(console.error).toHaveBeenCalledWith(
      'Docker SARIF comparison failed: Unexpected comparison failure',
    );

    expect(process.exitCode).toBe(1);
  });
});
