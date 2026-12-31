#!/usr/bin/env -S npx ts-node --transpile-only

import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';

type ImageType = 'ci' | 'puppeteer' | 'batch' | 'all';

interface BuildOptions {
  image: ImageType;
  context: string;
  tag: string;
}

function runCommand(command: string, args: string[]): void {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: process.env,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`${command} failed with exit code ${result.status}`);
  }
}

function getRepositoryRoot(): string {
  const result = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    encoding: 'utf8',
  });

  if (result.error || result.status !== 0) {
    throw new Error('Unable to determine repository root');
  }

  return result.stdout.trim();
}

function parseArgs(args: string[]): BuildOptions {
  const repositoryRoot = getRepositoryRoot();

  const options: BuildOptions = {
    image: 'all',
    context: repositoryRoot,
    tag: 'local',
  };

  let index = 0;

  if (args[0] && !args[0].startsWith('--')) {
    options.image = args[0] as ImageType;
    index++;
  }

  while (index < args.length) {
    const argument = args[index];

    if (
      argument === '--image' ||
      argument === '--context' ||
      argument === '--tag'
    ) {
      const value = args[index + 1];

      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for ${argument}`);
      }

      switch (argument) {
        case '--image':
          options.image = value as ImageType;
          break;

        case '--context':
          options.context = value;
          break;

        case '--tag':
          options.tag = value;
          break;
      }

      index += 2;
      continue;
    }

    throw new Error(`Unknown argument: ${argument}`);
  }

  if (!['ci', 'puppeteer', 'batch', 'all'].includes(options.image)) {
    throw new Error(`Invalid image type: ${options.image}`);
  }

  options.context = path.resolve(options.context);

  if (
    !existsSync(options.context) ||
    !statSync(options.context).isDirectory()
  ) {
    throw new Error(`Build context does not exist: ${options.context}`);
  }

  if (!options.tag.trim()) {
    throw new Error('Docker image tag cannot be empty');
  }

  return options;
}

function buildCi(context: string, tag: string): void {
  console.log(`Building CI Docker image from ${context}...`);

  runCommand('docker', [
    'build',
    '--platform',
    'linux/amd64',
    '--no-cache',
    '-t',
    `ef-cms-us-east-1:${tag}`,
    '-f',
    path.join(context, 'Dockerfile'),
    context,
  ]);

  console.log(`Built: ef-cms-us-east-1:${tag}`);
}

function buildPuppeteer(context: string, tag: string): void {
  console.log(`Building Puppeteer Docker image from ${context}...`);

  const dockerContext = path.join(context, 'web-api/runtimes/puppeteer');

  runCommand('docker', [
    'build',
    '--platform',
    'linux/amd64',
    '--no-cache',
    '-t',
    `dawson-puppeteer:${tag}`,
    '-f',
    path.join(dockerContext, 'Dockerfile'),
    dockerContext,
  ]);

  console.log(`Built: dawson-puppeteer:${tag}`);
}

function buildBatch(context: string, tag: string): void {
  console.log(`Building Batch Docker image from ${context}...`);

  const dockerContext = path.join(
    context,
    'web-api/terraform/modules/batch/docker-image',
  );

  runCommand('docker', [
    'build',
    '--platform',
    'linux/amd64',
    '--no-cache',
    '--build-arg',
    `AWS_REGION=${process.env.AWS_REGION || 'us-east-1'}`,
    '--build-arg',
    `WEBSOCKET_API_GATEWAY_ID=${process.env.WEBSOCKET_API_GATEWAY_ID || ''}`,
    '-t',
    `docket-entry-zipper:${tag}`,
    '-f',
    path.join(dockerContext, 'Dockerfile'),
    dockerContext,
  ]);

  console.log(`Built: docket-entry-zipper:${tag}`);
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));

  switch (options.image) {
    case 'ci':
      buildCi(options.context, options.tag);
      break;

    case 'puppeteer':
      buildPuppeteer(options.context, options.tag);
      break;

    case 'batch':
      buildBatch(options.context, options.tag);
      break;

    case 'all':
      buildCi(options.context, options.tag);
      buildPuppeteer(options.context, options.tag);
      buildBatch(options.context, options.tag);
      break;
  }

  console.log();
  console.log('Docker image build completed successfully.');
  console.log('Images are available locally for Trivy scanning.');
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));

  process.exitCode = 1;
}
