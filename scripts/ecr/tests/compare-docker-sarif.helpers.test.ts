import {
  compareDockerSarif,
  parseArgs,
  toReportFinding,
} from '../compare-docker-sarif.helpers';

import { mkdirSync, writeFileSync } from 'node:fs';
import {
  readSarifFindings,
  compareToolFindings,
} from '../../github-actions/compare-security-findings.helpers';

jest.mock('../../github-actions/compare-security-findings.helpers', () => {
  const originalModule = jest.requireActual(
    '../../github-actions/compare-security-findings.helpers',
  );

  return {
    ...originalModule,
    compareToolFindings: jest.fn(),
    readSarifFindings: jest.fn(),
  };
});

jest.mock('node:fs', () => ({
  mkdirSync: jest.fn(),
  writeFileSync: jest.fn(),
}));

describe('compare-docker-sarif.helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('parses required arguments', () => {
    expect(
      parseArgs([
        '--baseline',
        'baseline.sarif',
        '--candidate',
        'candidate.sarif',
        '--output',
        'comparison.json',
      ]),
    ).toEqual({
      baseline: 'baseline.sarif',
      candidate: 'candidate.sarif',
      output: 'comparison.json',
      baselineImage: 'baseline.sarif',
      candidateImage: 'candidate.sarif',
    });
  });

  it('rejects missing required arguments', () => {
    expect(() => parseArgs([])).toThrow(
      'Missing required Docker SARIF comparison arguments',
    );
  });

  it('rejects unknown arguments', () => {
    expect(() => parseArgs(['--unknown', 'value'])).toThrow(
      'Invalid Docker SARIF comparison arguments',
    );
  });

  it('converts findings to the Docker report format', () => {
    expect(
      toReportFinding({
        ruleId: 'CVE-A',
        packageName: 'openssl',
        installedVersion: '1.0',
        severity: 'HIGH',
        uri: 'Debian 13',
      }),
    ).toEqual({
      id: 'CVE-A',
      package: 'openssl',
      installed: '1.0',
      severity: 'HIGH',
      target: 'Debian 13',
    });
  });

  it('rejects a missing baseline report', () => {
    (readSarifFindings as jest.Mock)
      .mockReturnValueOnce(null)
      .mockReturnValueOnce([]);

    expect(() =>
      compareDockerSarif({
        baseline: 'missing.sarif',
        candidate: 'candidate.sarif',
        output: 'comparison.json',
        baselineImage: 'baseline:test',
        candidateImage: 'candidate:test',
      }),
    ).toThrow('Missing baseline SARIF: missing.sarif');
  });

  it('writes introduced, resolved and remaining findings', () => {
    (readSarifFindings as jest.Mock).mockReturnValue([]);

    (compareToolFindings as jest.Mock).mockReturnValue({
      newFindings: [],
      fixedFindings: [],
      existingFindings: [],
      regression: false,
    });

    compareDockerSarif({
      baseline: 'baseline.sarif',
      candidate: 'candidate.sarif',
      output: 'comparison.json',
      baselineImage: 'baseline:test',
      candidateImage: 'candidate:test',
    });

    expect(mkdirSync).toHaveBeenCalled();

    expect(writeFileSync).toHaveBeenCalledWith(
      'comparison.json',
      expect.stringContaining('"introduced": 0'),
      'utf8',
    );
  });
});
