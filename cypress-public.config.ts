import { defineConfig } from 'cypress';
import { getExposedCypressEnv } from './cypress/helpers/env/exposedCypressEnv';
import { toggleFeatureFlag } from './cypress/helpers/cypressTasks/postgres/featureFlagsCypress';
import { assertCorrectNetworkData } from './cypress/helpers/cypressTasks/network/assertCorrectNetworkData';
import { createCypressTestCaseGroup } from './cypress/helpers/cypressTasks/postgres/testCaseFixtures';
import type { CypressTestCaseGroupOptions } from './cypress/helpers/cypressTasks/postgres/testCaseFixtures';
import fs from 'fs';
import path from 'path';

export default defineConfig({
  defaultCommandTimeout: 60000,
  e2e: {
    baseUrl: 'http://localhost:5678',
    setupNodeEvents(on) {
      on('task', {
        assertCorrectNetworkData(payloads) {
          return assertCorrectNetworkData(payloads);
        },
        createCypressTestCaseGroup(args: CypressTestCaseGroupOptions) {
          return createCypressTestCaseGroup(args);
        },
        modifyDeployedDateTextFile(deployedDate) {
          fs.writeFileSync(
            path.join(__dirname, './dist-public/deployed-date.txt'),
            deployedDate,
          );
          return null;
        },
        setAllowedTerminalIpAddresses(ipAddresses) {
          return toggleFeatureFlag({
            flag: 'allowed-terminal-ips',
            flagValue: ipAddresses,
          });
        },
        table(message) {
          console.table(message);
          return null;
        },
        toggleFeatureFlag(args) {
          return toggleFeatureFlag(args);
        },
      });
    },
    specPattern: [
      'cypress/local-only/tests/integration/public/**/*.cy.ts',
      'cypress/local-only/tests/accessibility/public/**/*.cy.ts',
    ],
    supportFile: 'cypress/local-only/support/index.ts',
    testIsolation: false,
  },
  expose: getExposedCypressEnv(),
  fixturesFolder: 'cypress/helpers/file',
  injectDocumentDomain: true,
  reporter: 'spec',
  reporterOptions: {
    toConsole: true,
  },
  requestTimeout: 12000,
  screenshotOnRunFailure: false,
  screenshotsFolder: 'cypress/local-only/screenshots',
  video: true,
  videosFolder: 'cypress/local-only/videos',
  viewportHeight: 900,
  viewportWidth: 1200,
  watchForFileChanges: false,
});
