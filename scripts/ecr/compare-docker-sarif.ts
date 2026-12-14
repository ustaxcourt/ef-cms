#!/usr/bin/env node
/** DAW-29: informational local comparison of two Trivy SARIF reports. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  compareToolFindings,
  readSarifFindings,
  type Finding,
} from '../github-actions/compare-security-findings.helpers.ts';

type Options = {
  baseline: string;
  candidate: string;
  output: string;
  baselineImage: string;
  candidateImage: string;
};

function usage(): never {
  throw new Error(
    'Usage: compare-docker-sarif.ts --baseline FILE --candidate FILE --output FILE ' +
      '[--baseline-image IMAGE] [--candidate-image IMAGE]',
  );
}

function parseArgs(args: string[]): Options {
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
    if (!allowed.has(flag) || !value || value.startsWith('--') || values[flag])
      usage();
    values[flag] = value;
  }
  if (!values['--baseline'] || !values['--candidate'] || !values['--output'])
    usage();
  return {
    baseline: values['--baseline'],
    candidate: values['--candidate'],
    output: values['--output'],
    baselineImage: values['--baseline-image'] ?? values['--baseline'],
    candidateImage: values['--candidate-image'] ?? values['--candidate'],
  };
}

// Keep the existing JSON report shape so the Bash summary and orchestration
// script can continue to consume .counts, .introduced, .resolved, .remaining.
function toReportFinding(f: Finding) {
  return {
    id: f.ruleId,
    package: f.packageName,
    installed: f.installedVersion,
    severity: f.severity || 'UNKNOWN',
    target: f.uri,
  };
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  const stagingFindings = readSarifFindings(opts.baseline);
  const branchFindings = readSarifFindings(opts.candidate);
  if (stagingFindings === null)
    throw new Error(`Missing baseline SARIF: ${opts.baseline}`);
  if (branchFindings === null)
    throw new Error(`Missing candidate SARIF: ${opts.candidate}`);

  const comparison = compareToolFindings({
    stagingFindings,
    branchFindings,
    tool: 'trivy-image',
  });
  if (comparison.note) throw new Error(comparison.note);

  // Requires the shared helper's backward-compatible fixedFindings extension.
  const resolved = comparison.fixedFindings.map(toReportFinding);
  const introduced = comparison.newFindings.map(toReportFinding);
  const remaining = comparison.existingFindings.map(toReportFinding);
  const report = {
    baseline: opts.baselineImage,
    candidate: opts.candidateImage,
    introduced,
    resolved,
    remaining,
    counts: {
      introduced: introduced.length,
      resolved: resolved.length,
      remaining: remaining.length,
    },
  };
  mkdirSync(dirname(opts.output), { recursive: true });
  writeFileSync(opts.output, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

try {
  main();
} catch (error) {
  console.error(
    `Docker SARIF comparison failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
}
