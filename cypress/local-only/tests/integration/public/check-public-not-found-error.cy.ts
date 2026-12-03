import type { PublicDataValidationResult } from '../../../../helpers/cypressTasks/network/assertCorrectNetworkData';

describe('Public user verifies not found error pages are displayed', function () {
  describe('case detail', () => {
    it('should display the not found error page when routing to a case that does not exist', () => {
      cy.visit('/case-detail/999-999999999');

      cy.get('div.big-blue-header h1').should('contain', 'Error 404');
      cy.get('a#home').should('exist');
      cy.get('a#home').click();
      cy.get('div.big-blue-header h1').should('not.contain', 'Error 404');
    });
  });

  describe('Public 404 response validation', () => {
    const docketNumber = '999-999999999';
    const expectedMessage = 'Case 999-99 was not found.';
    const publicApiBaseUrl = 'http://localhost:4001';

    it('accepts the expected not-found response for public case endpoints', () => {
      cy.task<PublicDataValidationResult>('assertCorrectNetworkData', [
        {
          method: 'GET',
          responseBody: expectedMessage,
          statusCode: 404,
          url: `${publicApiBaseUrl}/public-api/cases/${docketNumber}?excludeDocketEntries=true`,
        },
        {
          method: 'GET',
          responseBody: expectedMessage,
          statusCode: 404,
          url: `${publicApiBaseUrl}/public-api/cases/${docketNumber}/docket-entries?page=0`,
        },
      ]).then(result => {
        cy.wrap(result.passed).should('equal', true);
        cy.wrap(result.findings).should('be.empty');
      });
    });

    it('rejects unexpected public case not-found response messages', () => {
      cy.task<PublicDataValidationResult>('assertCorrectNetworkData', [
        {
          method: 'GET',
          responseBody: 'The case was not found.',
          statusCode: 404,
          url: `${publicApiBaseUrl}/public-api/cases/${docketNumber}?excludeDocketEntries=true`,
        },
      ]).then(result => {
        cy.wrap(result.passed).should('equal', false);
        cy.wrap(result.findings.map(({ fieldName }) => fieldName)).should(
          'include',
          'responseBody',
        );
      });
    });

    it('does not exempt other 404 endpoints or request methods', () => {
      cy.task<PublicDataValidationResult>('assertCorrectNetworkData', [
        {
          method: 'POST',
          responseBody: {
            docketNumber,
            entityName: 'PublicCase',
            ssn: 'TEST-SSN',
          },
          statusCode: 404,
          url: `${publicApiBaseUrl}/public-api/cases/${docketNumber}`,
        },
        {
          method: 'GET',
          responseBody: {
            docketNumber,
            entityName: 'PublicCase',
            ssn: 'TEST-SSN',
          },
          statusCode: 404,
          url: `${publicApiBaseUrl}/public-api/trial-sessions/unknown`,
        },
      ]).then(result => {
        cy.wrap(result.findings.map(({ fieldName }) => fieldName)).should(
          'deep.equal',
          ['ssn', 'ssn'],
        );
      });
    });

    it('continues to reject restricted fields in a not-found response', () => {
      cy.task<PublicDataValidationResult>('assertCorrectNetworkData', [
        {
          method: 'GET',
          responseBody: {
            docketNumber,
            entityName: 'PublicCase',
            ssn: 'TEST-SSN',
          },
          statusCode: 404,
          url: `${publicApiBaseUrl}/public-api/cases/${docketNumber}?excludeDocketEntries=true`,
        },
      ]).then(result => {
        cy.wrap(result.passed).should('equal', false);
        cy.wrap(result.findings.map(({ fieldName }) => fieldName)).should(
          'include',
          'ssn',
        );
        cy.wrap(result.findings.map(({ location }) => location)).should(
          'include',
          'responseBody',
        );
      });
    });

    it('continues to validate other non-successful response statuses', () => {
      cy.task<PublicDataValidationResult>('assertCorrectNetworkData', [
        {
          method: 'GET',
          responseBody: {
            docketNumber,
            entityName: 'PublicCase',
            ssn: 'TEST-SSN',
          },
          statusCode: 500,
          url: `${publicApiBaseUrl}/public-api/cases/${docketNumber}?excludeDocketEntries=true`,
        },
      ]).then(result => {
        cy.wrap(result.passed).should('equal', false);
        cy.wrap(result.findings.map(({ fieldName }) => fieldName)).should(
          'include',
          'ssn',
        );
        cy.wrap(result.findings.map(({ location }) => location)).should(
          'include',
          'responseBody',
        );
      });
    });
  });

  describe('random unroutable URL', () => {
    it('should display the not found error page when routing to a random URL that cannot be otherwise fulfilled by the router', () => {
      cy.visit('/this/definitely-does-not/exist');

      cy.get('div.big-blue-header h1').should('contain', 'Error 404');
      cy.get('a#home').should('exist');
      cy.get('a#home').click();
      cy.get('div.big-blue-header h1').should('not.contain', 'Error 404');
    });
  });
});
