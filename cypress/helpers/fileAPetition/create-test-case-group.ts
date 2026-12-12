import type {
  CypressTestCaseGroup,
  CypressTestCaseGroupOptions,
} from '../cypressTasks/postgres/testCaseFixtures';

export const createTestCaseGroup = (
  options: CypressTestCaseGroupOptions = {},
): Cypress.Chainable<CypressTestCaseGroup> =>
  cy.task('createCypressTestCaseGroup', options);
