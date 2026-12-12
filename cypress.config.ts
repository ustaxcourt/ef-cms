import {
  confirmUser,
  deleteAllCypressTestAccounts,
  getUserByEmail,
} from './cypress/helpers/cypressTasks/cognito/cognito-helpers';
import { defineConfig } from 'cypress';
import { getExposedCypressEnv } from './cypress/helpers/env/exposedCypressEnv';
import {
  deleteAllFilesInFolder,
  ensureFolderExists,
} from './cypress/local-only/support/database';
import {
  expireUserConfirmationCode,
  getDocketEntryIdsByDocketNumberAndEventCode,
  getDocketEntryPageCountByDocketNumberAndEventCode,
  getEmailVerificationToken,
  getNewAccountVerificationCode,
} from './cypress/helpers/cypressTasks/postgres/postgres-helpers';
import { changeUserAccountStatus } from './cypress/helpers/cypressTasks/postgres/changeUserAccountStatus';
import { parsePdf } from './cypress/helpers/cypressTasks/pdf/parsePdf';
import { overrideIdleTimeouts } from './cypress/local-only/support/idleLogoutHelpers';
import { unzipFile } from './cypress/helpers/file/unzip-file';
import { waitForNoce } from './cypress/helpers/cypressTasks/postgres/wait-for-noce';
import type { Page } from 'puppeteer-core';
import { retry, setup } from '@cypress/puppeteer';
import {
  getRawFeatureFlagValue,
  toggleFeatureFlag,
} from './cypress/helpers/cypressTasks/postgres/featureFlagsCypress';
import { assertCorrectNetworkData } from './cypress/helpers/cypressTasks/network/assertCorrectNetworkData';
import { createCypressElectronicCase } from './cypress/helpers/cypressTasks/postgres/electronicCaseFixtures';
import type { CypressElectronicCaseOptions } from './cypress/helpers/cypressTasks/postgres/electronicCaseFixtures';
import { createCypressTestCaseGroup } from './cypress/helpers/cypressTasks/postgres/testCaseFixtures';
import type { CypressTestCaseGroupOptions } from './cypress/helpers/cypressTasks/postgres/testCaseFixtures';
import { createCypressTestMessageSortingFixture } from './cypress/helpers/cypressTasks/postgres/messageFixtures';
import {
  cloneCypressTestDocketEntriesToCaseGroup,
  createCypressTestMotionResponseCase,
} from './cypress/helpers/cypressTasks/postgres/caseDocumentFixtures';
import {
  deleteCasesByDocketNumbers,
  insertCasesWithStatusHistory,
} from './cypress/helpers/cypressTasks/postgres/caseStatusHistoryCypress';
import {
  deleteTestUsers,
  insertTestDocketClerks,
} from './cypress/helpers/cypressTasks/postgres/testUsersCypress';
import {
  createTestTrialSession,
  updateTestTrialSessionStartDate,
} from './cypress/helpers/cypressTasks/postgres/trialSessionCypress';
import type { CypressTestTrialSessionOptions } from './cypress/helpers/cypressTasks/postgres/trialSessionCypress';

export default defineConfig({
  chromeWebSecurity: true,
  defaultCommandTimeout: 60000,
  e2e: {
    baseUrl: 'http://localhost:1234',
    experimentalStudio: true,
    setupNodeEvents(on) {
      on('task', {
        assertCorrectNetworkData(payloads) {
          return assertCorrectNetworkData(payloads);
        },
        confirmUser({ email }) {
          return confirmUser({ email });
        },
        deleteAllCypressTestAccounts() {
          return deleteAllCypressTestAccounts();
        },
        deleteCasesByDocketNumbers({ docketNumbers }) {
          return deleteCasesByDocketNumbers({ docketNumbers });
        },
        deleteTestUsers({ userIds }: { userIds: string[] }) {
          return deleteTestUsers({ userIds });
        },
        deleteAllFilesInFolder(dir) {
          return deleteAllFilesInFolder(dir);
        },
        ensureFolderExists(directory) {
          return ensureFolderExists(directory);
        },
        expireUserConfirmationCode(email: string) {
          return expireUserConfirmationCode(email);
        },
        getEmailVerificationToken({ email }) {
          return getEmailVerificationToken({ email });
        },
        getRawFeatureFlagValue({ flag }) {
          return getRawFeatureFlagValue({ flag });
        },
        getNewAccountVerificationCode({ email }) {
          return getNewAccountVerificationCode({ email });
        },
        changeUserAccountStatus({
          email,
          accountStatus,
        }: {
          email: string;
          accountStatus: string;
        }) {
          return changeUserAccountStatus({ email, accountStatus });
        },
        createCypressTestCaseGroup(args: CypressTestCaseGroupOptions) {
          return createCypressTestCaseGroup(args);
        },
        createCypressElectronicCase(args: CypressElectronicCaseOptions) {
          return createCypressElectronicCase(args);
        },
        createCypressTestMessageSortingFixture() {
          return createCypressTestMessageSortingFixture();
        },
        cloneCypressTestDocketEntriesToCaseGroup(args) {
          return cloneCypressTestDocketEntriesToCaseGroup(args);
        },
        createCypressTestMotionResponseCase(args) {
          return createCypressTestMotionResponseCase(args);
        },
        createTestTrialSession(args: CypressTestTrialSessionOptions) {
          return createTestTrialSession(args);
        },
        getDocketEntryIdsByDocketNumberAndEventCode({
          docketNumber,
          eventCode,
        }: {
          docketNumber: string;
          eventCode: string;
        }) {
          return getDocketEntryIdsByDocketNumberAndEventCode({
            docketNumber,
            eventCode,
          });
        },
        getDocketEntryPageCountByDocketNumberAndEventCode({
          docketNumber,
          eventCode,
        }: {
          docketNumber: string;
          eventCode: string;
        }) {
          return getDocketEntryPageCountByDocketNumberAndEventCode({
            docketNumber,
            eventCode,
          });
        },
        getUserByEmail(email: string) {
          return getUserByEmail(email);
        },
        insertCasesWithStatusHistory({ cases }) {
          return insertCasesWithStatusHistory({ cases });
        },
        insertTestDocketClerks({ users }) {
          return insertTestDocketClerks({ users });
        },
        parsePdf({ filePath }) {
          return parsePdf({ filePath });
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
        updateTestTrialSessionStartDate(args: {
          docketNumber?: string;
          startDate: string;
          trialSessionId: string;
        }) {
          return updateTestTrialSessionStartDate(args);
        },
        unzipFile({ fileName }) {
          return unzipFile({ fileName });
        },
        waitForNoce({ docketNumber }: { docketNumber: string }) {
          return waitForNoce({ docketNumber });
        },
      });
      // Setup for puppeteer, which supports multi-tab tests
      // Define your function in onMessage, and call it like cy.puppeteer('yourFunctionName', arg1, arg2 ...)
      setup({
        on,
        onMessage: {
          async closeTab(browser: any, url: string) {
            const desiredPage = await retry<Promise<Page>>(async () => {
              const pages: Page[] = await browser.pages();
              const page = pages.find(p => p.url().includes(url));
              if (!page) throw new Error('Could not find page');
              return page;
            });
            await desiredPage.close();
          },
          async openNewTab(
            browser: any,
            url: string,
            areYouStillThereTime: number,
            sessionTimeout: number,
          ) {
            const page = await browser.newPage();
            await page.goto(url, { waitUntil: 'networkidle2' });

            await page.evaluate(overrideIdleTimeouts, {
              areYouStillThereTime,
              sessionTimeout,
            });

            return page;
          },
          async verifyAllTabsAreOnIdleLogout(
            browser: any,
            close: boolean = true,
          ) {
            // We must retry this call as the pages are sometimes not fully loaded.
            await retry(
              async () => {
                // Note that browser.pages is *not* sorted in any particular order.
                const pages: Page[] = await browser.pages();
                for (const page of pages) {
                  if (page.url().includes('.cy.ts')) {
                    continue;
                  }

                  await page.bringToFront();

                  if (!page.url().includes('/idle-logout')) {
                    throw new Error('Page is not on idle logout screen!');
                  }

                  if (close) {
                    await page.close();
                  }
                }
              },
              { delayBetweenTries: 1000, timeout: 30000 },
            );

            return true;
          },
        },
      });
    },
    specPattern: 'cypress/local-only/tests/**/*.cy.ts',
    supportFile: 'cypress/local-only/support/index.ts',
    testIsolation: false,
  },
  expose: getExposedCypressEnv(),
  fixturesFolder: 'cypress/helpers/file',
  reporter: 'spec',
  reporterOptions: {
    toConsole: true,
  },
  requestTimeout: 60000,
  retries: 0,
  screenshotOnRunFailure: false,
  screenshotsFolder: 'cypress/local-only/screenshots',
  video: true,
  videosFolder: 'cypress/local-only/videos',
  viewportHeight: 900,
  viewportWidth: 1200,
  watchForFileChanges: false,
});
