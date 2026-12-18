#!/usr/bin/env -S npx ts-node --transpile-only

/**
 * DAW-29: Compare a locally built Docker image against a selected baseline.
 *
 * The baseline may be a published ECR image.
 * Informational only: does not push, deploy, or update security findings.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

import { compareDockerSarif } from './compare-docker-sarif.helpers';

type Options = {
  baseline: string;
  candidate: string;
  outputDir: string;
  pullBaseline: boolean;
};

type Vulnerability = {
  id: string;
  package: string;
  installed: string;
  severity: string;
  target: string;
};

type ComparisonReport = {
  baseline: string;
  candidate: string;
  introduced: Vulnerability[];
  resolved: Vulnerability[];
  remaining: Vulnerability[];
  counts: {
    introduced: number;
    resolved: number;
    remaining: number;
  };
};

const usage = (): void => {
  console.log(
    `
Usage: compare-docker-vulnerabilities.ts --baseline IMAGE --candidate IMAGE [--pull-baseline] [--output-dir DIR]

Both images are scanned locally using Trivy.

The baseline may be a local image or an ECR registry reference.
--pull-baseline explicitly pulls the baseline image before scanning.

No ECR uploads, CI/CD changes, or Security inventory updates occur.
`.trim(),
  );
};

const parseArgs = (args: string[]): Options => {
  const options: Options = {
    baseline: '',
    candidate: '',
    outputDir: '.trivy-reports',
    pullBaseline: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '-h' || arg === '--help') {
      usage();
      process.exit(0);
    }

    switch (arg) {
      case '--baseline':
        options.baseline = args[++i] ?? '';
        break;

      case '--candidate':
        options.candidate = args[++i] ?? '';
        break;

      case '--output-dir':
        options.outputDir = args[++i] ?? '';
        break;

      case '--pull-baseline':
        options.pullBaseline = true;
        break;

      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!options.baseline || !options.candidate || !options.outputDir) {
    throw new Error('Missing required comparison arguments');
  }

  return options;
};

const run = (command: string, args: string[]): void => {
  execFileSync(command, args, {
    stdio: 'inherit',
  });
};

const imageExists = (image: string): boolean => {
  try {
    execFileSync('docker', ['image', 'inspect', image], {
      stdio: 'ignore',
    });

    return true;
  } catch {
    return false;
  }
};

const printFindings = (
  category: 'introduced' | 'resolved' | 'remaining',
  findings: Vulnerability[],
): void => {
  console.log();
  console.log(category.toUpperCase());

  for (const finding of findings) {
    console.log(
      `  ${finding.severity} ${finding.id} ${finding.package} ${finding.installed} [${finding.target}]`,
    );
  }
};

const app = (): void => {
  const options = parseArgs(process.argv.slice(2));

  const outputDir = path.resolve(options.outputDir);

  const baselineSarif = path.join(outputDir, 'baseline.sarif');
  const candidateSarif = path.join(outputDir, 'candidate.sarif');
  const comparisonJson = path.join(outputDir, 'comparison.json');

  mkdirSync(outputDir, { recursive: true });

  for (const file of [baselineSarif, candidateSarif, comparisonJson]) {
    if (existsSync(file)) {
      rmSync(file);
    }
  }

  if (options.pullBaseline) {
    console.log(`Pulling baseline image: ${options.baseline}`);

    run('docker', ['pull', '--platform', 'linux/amd64', options.baseline]);
  }

  for (const image of [options.baseline, options.candidate]) {
    if (!imageExists(image)) {
      throw new Error(
        `Image not found locally: ${image} (use docker pull or --pull-baseline)`,
      );
    }
  }

  console.log(`Scanning baseline: ${options.baseline}`);

  run('trivy', [
    'image',
    '--image-src',
    'docker',
    '--scanners',
    'vuln',
    '--format',
    'sarif',
    '--output',
    baselineSarif,
    options.baseline,
  ]);

  console.log(`Scanning candidate: ${options.candidate}`);

  run('trivy', [
    'image',
    '--image-src',
    'docker',
    '--scanners',
    'vuln',
    '--skip-db-update',
    '--skip-java-db-update',
    '--format',
    'sarif',
    '--output',
    candidateSarif,
    options.candidate,
  ]);

  compareDockerSarif({
    baseline: baselineSarif,
    candidate: candidateSarif,
    baselineImage: options.baseline,
    candidateImage: options.candidate,
    output: comparisonJson,
  });

  const report = JSON.parse(
    readFileSync(comparisonJson, 'utf8'),
  ) as ComparisonReport;

  console.log();
  console.log('DAW-29 Docker vulnerability comparison');
  console.log(`Baseline:  ${report.baseline}`);
  console.log(`Candidate: ${report.candidate}`);

  console.log(`Introduced: ${report.counts.introduced}`);
  console.log(`Resolved:   ${report.counts.resolved}`);
  console.log(`Remaining:  ${report.counts.remaining}`);

  if (report.counts.introduced === 0) {
    console.log(
      'RESULT: No new vulnerabilities would be introduced compared with the selected baseline.',
    );
  } else {
    console.log(
      'RESULT: New vulnerabilities would be introduced compared with the selected baseline.',
    );
  }

  printFindings('introduced', report.introduced);
  printFindings('resolved', report.resolved);
  printFindings('remaining', report.remaining);

  console.log();
  console.log(`Full JSON report: ${comparisonJson}`);
};

try {
  app();
} catch (error) {
  console.error(
    `Docker vulnerability comparison failed: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );

  process.exitCode = 1;
}
