import '../support/commands/keepAliases';
import 'cypress-file-upload';

before(() => {
  // Skip subsequent tests in spec when one fails.
  (cy.state('runnable').ctx as Mocha.Context).currentTest?.parent?.bail(true);
});

beforeEach(() => {
  // Cypress resets intercepts between tests; register this route for each test.
  // Keep the matcher limited to our APIs because intercepting S3 corrupts uploads.
  cy.intercept('https://*api-*.*.*.*/**', req => {
    req.headers['x-test-user'] = 'true';
  });
});
