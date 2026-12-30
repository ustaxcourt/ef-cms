#!/usr/bin/env -S npx ts-node --transpile-only

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

interface Options {
  baseline: string;
  candidate: string;
  pullBaseline: boolean;
  outputDir: string;
}

interface Finding {
  severity?: string;
  id?: string;
  package?: string;
  installed?: string;
  target?: string;
}

interface Comparison {
  counts: {
    introduced: number;
    resolved: number;
    remaining: number;
  };
  introduced: Finding[];
  resolved: Finding[];
  remaining: Finding[];
}

type Category = 'introduced' | 'resolved' | 'remaining';

function usage(): void {
  console.log(`
Usage: compare-docker-vulnerabilities.ts \\
  --baseline IMAGE \\
  --candidate IMAGE \\
  [--pull-baseline] \\
  [--output-dir DIR]

Both images are scanned locally using Trivy.

The baseline may be a local image or an ECR image.

--pull-baseline explicitly pulls the baseline before scanning.

No images are pushed or deployed.
`);
}

function runCommand(
  command: string,
  args: string[],
  captureOutput = false,
): string {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    env: process.env,
    stdio: captureOutput ? 'pipe' : 'inherit',
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      `${command} failed with exit code ${result.status}` +
        (captureOutput && result.stderr ? `: ${result.stderr.trim()}` : ''),
    );
  }

  return captureOutput ? result.stdout : '';
}

export function parseArgs(args: string[]): Options | null {
  const options: Options = {
    baseline: '',
    candidate: '',
    pullBaseline: false,
    outputDir: '.trivy-reports',
  };

  for (let index = 0; index < args.length; index++) {
    const argument = args[index];

    if (argument === '--help' || argument === '-h') {
      usage();
      return null;
    }

    if (argument === '--pull-baseline') {
      options.pullBaseline = true;
      continue;
    }

    if (
      argument === '--baseline' ||
      argument === '--candidate' ||
      argument === '--output-dir'
    ) {
      const value = args[++index];

      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for ${argument}`);
      }

      switch (argument) {
        case '--baseline':
          options.baseline = value;
          break;

        case '--candidate':
          options.candidate = value;
          break;

        case '--output-dir':
          options.outputDir = value;
          break;
      }

      continue;
    }

    throw new Error(`Unknown argument: ${argument}`);
  }

  if (!options.baseline || !options.candidate) {
    throw new Error('Both --baseline and --candidate are required');
  }

  options.outputDir = path.resolve(options.outputDir);

  return options;
}

function checkPrerequisites(): void {
  for (const command of ['docker', 'trivy']) {
    runCommand(command, ['--version'], true);
  }
}

function inspectImage(image: string): void {
  try {
    runCommand('docker', ['image', 'inspect', image], true);
  } catch {
    throw new Error(
      `Image not found locally: ${image}. ` +
        'Pull the image or use --pull-baseline.',
    );
  }
}

function scanImage(image: string, output: string, skipDbUpdate: boolean): void {
  const args = ['image', '--image-src', 'docker', '--scanners', 'vuln'];

  if (skipDbUpdate) {
    args.push('--skip-db-update', '--skip-java-db-update');
  }

  args.push('--format', 'sarif', '--output', output, image);

  runCommand('trivy', args);
}

function readComparison(file: string): Comparison {
  if (!existsSync(file)) {
    throw new Error(`Comparison report not found: ${file}`);
  }

  const comparison = JSON.parse(readFileSync(file, 'utf8')) as Comparison;

  if (
    !comparison.counts ||
    !Array.isArray(comparison.introduced) ||
    !Array.isArray(comparison.resolved) ||
    !Array.isArray(comparison.remaining)
  ) {
    throw new Error('Invalid comparison report');
  }

  for (const category of [
    'introduced',
    'resolved',
    'remaining',
  ] as Category[]) {
    const count = comparison.counts[category];

    if (
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count !== comparison[category].length
    ) {
      throw new Error(`Invalid comparison count for ${category}`);
    }
  }

  return comparison;
}

function printFindings(category: Category, findings: Finding[]): void {
  console.log();
  console.log(category.toUpperCase());

  if (findings.length === 0) {
    console.log('  No vulnerabilities.');
    return;
  }

  for (const finding of findings) {
    console.log(
      `  ${finding.severity ?? ''} ` +
        `${finding.id ?? ''} ` +
        `${finding.package ?? ''} ` +
        `${finding.installed ?? ''} ` +
        `[${finding.target ?? ''}]`,
    );
  }
}

function printSummary(
  baseline: string,
  candidate: string,
  comparison: Comparison,
  reportFile: string,
): void {
  console.log();
  console.log('DAW-29 Docker vulnerability comparison');
  console.log(`Baseline:  ${baseline}`);
  console.log(`Candidate: ${candidate}`);

  console.log(`Introduced: ${comparison.counts.introduced}`);
  console.log(`Resolved:   ${comparison.counts.resolved}`);
  console.log(`Remaining:  ${comparison.counts.remaining}`);

  if (comparison.counts.introduced === 0) {
    console.log(
      'RESULT: No new vulnerabilities would be introduced ' +
        'compared with the selected baseline.',
    );
  } else {
    console.log(
      'RESULT: New vulnerabilities would be introduced ' +
        'compared with the selected baseline.',
    );
  }

  printFindings('introduced', comparison.introduced);
  printFindings('resolved', comparison.resolved);
  printFindings('remaining', comparison.remaining);

  console.log();
  console.log(`Full JSON report: ${reportFile}`);
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));

  if (!options) {
    return;
  }

  checkPrerequisites();

  mkdirSync(options.outputDir, { recursive: true });

  const baselineReport = path.join(options.outputDir, 'baseline.sarif');

  const candidateReport = path.join(options.outputDir, 'candidate.sarif');

  const comparisonReport = path.join(options.outputDir, 'comparison.json');

  for (const file of [baselineReport, candidateReport, comparisonReport]) {
    rmSync(file, { force: true });
  }

  if (options.pullBaseline) {
    console.log(`Pulling baseline image: ${options.baseline}`);

    runCommand('docker', [
      'pull',
      '--platform',
      'linux/amd64',
      options.baseline,
    ]);
  }

  inspectImage(options.baseline);
  inspectImage(options.candidate);

  console.log(`Scanning baseline: ${options.baseline}`);

  scanImage(options.baseline, baselineReport, false);

  console.log(`Scanning candidate: ${options.candidate}`);

  scanImage(options.candidate, candidateReport, true);

  runCommand('npm', [
    'run',
    'ecr:compare-sarif',
    '--',
    '--baseline',
    baselineReport,
    '--candidate',
    candidateReport,
    '--baseline-image',
    options.baseline,
    '--candidate-image',
    options.candidate,
    '--output',
    comparisonReport,
  ]);

  const comparison = readComparison(comparisonReport);

  printSummary(
    options.baseline,
    options.candidate,
    comparison,
    comparisonReport,
  );
}

export function run(): void {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));

    process.exitCode = 1;
  }
}

if (require.main === module) {
  run();
}
