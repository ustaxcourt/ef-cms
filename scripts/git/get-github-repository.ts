#!/usr/bin/env -S npx ts-node --transpile-only

import { execFileSync } from 'node:child_process';
import { getGitHubRepositoryFromRemoteUrl } from '../github-actions/deploy-to-environment.helpers';

const originRemoteUrl = execFileSync('git', ['remote', 'get-url', 'origin'], {
  encoding: 'utf8',
});

process.stdout.write(`${getGitHubRepositoryFromRemoteUrl(originRemoteUrl)}\n`);
