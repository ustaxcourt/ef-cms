import { compareDockerSarif, parseArgs } from './compare-docker-sarif.helpers';

try {
  const options = parseArgs(process.argv.slice(2));
  compareDockerSarif(options);
} catch (error) {
  console.error(
    `Docker SARIF comparison failed: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );

  process.exitCode = 1;
}
