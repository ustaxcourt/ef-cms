import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  PROCEDURE_TYPES_MAP,
} from '@shared/business/entities/EntityConstants';
import { loginAsDocketClerk } from 'cypress/helpers/authentication/login-as-helpers';
import { createAndServePaperPetition } from 'cypress/helpers/fileAPetition/create-and-serve-paper-petition';

describe('Custom Case Report filters', () => {
  it('should validate filters and return matching cases', () => {
    createAndServePaperPetition({
      caseStatus: CASE_STATUS_TYPES.new,
      caseType: CASE_TYPES_MAP.deficiency,
      leadCaseJudge: 'Chief Judge',
      procedureType: PROCEDURE_TYPES_MAP.small,
      yearReceived: '2012',
      trialLocation: 'Birmingham, Alabama',
    }).then(({ docketNumber }) => {
      loginAsDocketClerk();
      cy.visit('/reports/custom-case');

      cy.get('input[name="filingMethod"]').first().should('be.checked');
      cy.get('input[name="procedureType"]').first().should('be.checked');
      cy.get('[data-testid="export-custom-case-report"]').should('be.disabled');

      cy.get('[data-testid="caseCreationStartDate-date-start-input"]')
        .filter(':visible')
        .should('have.length', 1);
      cy.get('[data-testid="caseCreationStartDate-date-start-input"]')
        .filter(':visible')
        .type('blegh');
      cy.get('[data-testid="submit-custom-case-report-button"]').click();
      cy.contains('Enter date in format MM/DD/YYYY.').should('be.visible');

      cy.get('[data-testid="caseCreationStartDate-date-start-input"]')
        .filter(':visible')
        .clear();
      cy.get('[data-testid="caseCreationStartDate-date-start-input"]')
        .filter(':visible')
        .type('01/01/2012');
      cy.get('[data-testid="caseCreationEndDate-date-end-input"]')
        .filter(':visible')
        .type('01/03/2012');
      cy.get('input[name="filingMethod"]').eq(2).check({ force: true });

      cy.get('[data-testid="case-status-search"]').click();
      cy.contains('[role="option"]', 'New').click();
      cy.get('[data-testid="case-type-search"]').click();
      cy.contains('[role="option"]', 'Deficiency').click();
      cy.get('[data-testid="judges-search"]').click();
      cy.contains('[role="option"]', 'Chief Judge').click();
      cy.get('[data-testid="trial-location-search"]').click();
      cy.contains('[role="option"]', 'Birmingham, Alabama').click();

      cy.get('[data-testid="submit-custom-case-report-button"]').click();
      cy.get(`[data-testid="custom-case-report-row-${docketNumber}"]`).should(
        'be.visible',
      );
    });
  });
});
