#!/usr/bin/env -S npx ts-node --transpile-only

import path from 'node:path';
import {
  type ScriptConfig,
  parseArgsAndEnvVars,
} from '../helpers/parseArgsAndEnvVars';
import { runCommand } from '../helpers/runCommand';

const scriptConfig: ScriptConfig = {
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
};

const {
  accessKeyId,
  accountId,
  currentColor,
  env,
  region,
  secretAccessKey,
  sessionToken,
} = parseArgsAndEnvVars(scriptConfig) as {
  accessKeyId: string;
  accountId: string;
  currentColor: string;
  env: string;
  region: string;
  secretAccessKey: string;
  sessionToken: string;
};

async function app() {
  const batchDockerImageName = `docket-entry-zipper-${env}-${currentColor}-${region}`;

  const sourceEcrLoginPassword = await runCommand(
    'aws',
    ['ecr', 'get-login-password', '--region', region],
    {
      AWS_ACCESS_KEY_ID: accessKeyId,
      AWS_ACCOUNT_ID: accountId,
      AWS_REGION: region,
      AWS_SECRET_ACCESS_KEY: secretAccessKey,
      AWS_SESSION_TOKEN: sessionToken,
    },
  );

  console.log(`Logging in to the ${env} ECR...`);
  await runCommand(
    'docker',
    [
      'login',
      '-u',
      'AWS',
      '--password',
      sourceEcrLoginPassword,
      `${accountId}.dkr.ecr.${region}.amazonaws.com`,
    ],
    undefined,
    { captureStdout: false, streamStdout: true },
  );

  console.log(
    `Pulling docker image ${batchDockerImageName} from the ${env} ECR...`,
  );
  await runCommand(
    'docker',
    [
      'pull',
      `${accountId}.dkr.ecr.${region}.amazonaws.com/${batchDockerImageName}:latest`,
    ],
    undefined,
    { captureStdout: false, streamStdout: true },
  );

  // todo: add scanning logic here
  const baselineImage =
    `${accountId}.dkr.ecr.${region}.amazonaws.com/` +
    `${batchDockerImageName}:latest`;

  const candidateImage = 'docket-entry-zipper:local';

  const outputDir = path.resolve(
    __dirname,
    '../../.trivy-reports/daw-29/batch',
  );

  console.log('Comparing Batch Docker image vulnerabilities...');

  await runCommand(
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

  console.log(`Batch vulnerability report: ${outputDir}/comparison.json`);
}

void app();
