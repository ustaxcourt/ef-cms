import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  compareToolFindings,
  readSarifFindings,
  type Finding,
} from '../github-actions/compare-security-findings.helpers';

export type Options = {
  baseline: string;
  candidate: string;
  output: string;
  baselineImage: string;
  candidateImage: string;
};

export const parseArgs = (args: string[]): Options => {
  const values: Record<string, string> = {};

  const allowed = new Set([
    '--baseline',
    '--candidate',
    '--output',
    '--baseline-image',
    '--candidate-image',
  ]);

  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i];
    const value = args[i + 1];

    if (
      !allowed.has(flag) ||
      !value ||
      value.startsWith('--') ||
      values[flag]
    ) {
      throw new Error('Invalid Docker SARIF comparison arguments');
    }

    values[flag] = value;
  }

  if (!values['--baseline'] || !values['--candidate'] || !values['--output']) {
    throw new Error('Missing required Docker SARIF comparison arguments');
  }

  return {
    baseline: values['--baseline'],
    candidate: values['--candidate'],
    output: values['--output'],
    baselineImage: values['--baseline-image'] ?? values['--baseline'],
    candidateImage: values['--candidate-image'] ?? values['--candidate'],
  };
};

export const toReportFinding = (finding: Finding) => ({
  id: finding.ruleId,
  package: finding.packageName,
  installed: finding.installedVersion,
  severity: finding.severity || 'UNKNOWN',
  target: finding.uri,
});

export const compareDockerSarif = (options: Options): void => {
  const baselineFindings = readSarifFindings(options.baseline);
  const candidateFindings = readSarifFindings(options.candidate);

  if (baselineFindings === null) {
    throw new Error(`Missing baseline SARIF: ${options.baseline}`);
  }

  if (candidateFindings === null) {
    throw new Error(`Missing candidate SARIF: ${options.candidate}`);
  }

  const normalizeBatchFinding = (finding: Finding): Finding => ({
    ...finding,
    uri:
      finding.uri === 'library/docket-entry-zipper' ||
      /^docket-entry-zipper-[a-z0-9-]+$/.test(finding.uri)
        ? 'batch-image'
        : finding.uri,
  });

  const comparison = compareToolFindings({
    stagingFindings: baselineFindings.map(normalizeBatchFinding),
    branchFindings: candidateFindings.map(normalizeBatchFinding),
    tool: 'trivy-image',
  });

  if (comparison.note) {
    throw new Error(comparison.note);
  }

  const introduced = comparison.newFindings.map(toReportFinding);
  const resolved = comparison.fixedFindings.map(toReportFinding);
  const remaining = comparison.existingFindings.map(toReportFinding);

  const report = {
    baseline: options.baselineImage,
    candidate: options.candidateImage,
    introduced,
    resolved,
    remaining,
    counts: {
      introduced: introduced.length,
      resolved: resolved.length,
      remaining: remaining.length,
    },
  };

  mkdirSync(dirname(options.output), { recursive: true });

  writeFileSync(options.output, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
};
