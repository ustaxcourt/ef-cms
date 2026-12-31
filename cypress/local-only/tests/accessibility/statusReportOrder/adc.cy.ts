import { checkA11y } from '../../../support/generalCommands/checkA11y';
import { loginAsAdc } from '../../../../helpers/authentication/login-as-helpers';

describe('Status Report Order - ADC Accessibility', () => {
  beforeEach(() => {
    Cypress.session.clearCurrentSessionData();
  });

  it('should be free of a11y issues when editing a draft', () => {
    loginAsAdc();
    cy.visit(
      '/case-detail/107-19/documents/49acedbf-978d-476c-aae9-42bb75595dd3/status-report-order-edit',
    );
    cy.get('#order-type-status-report').should('be.checked');
    cy.get('[data-testid="save-draft-button"]').should('exist');

    checkA11y();
  });
});
