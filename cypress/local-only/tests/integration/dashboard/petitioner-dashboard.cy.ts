import { loginAsPetitioner } from 'cypress/helpers/authentication/login-as-helpers';
import { createTestPaperCase } from 'cypress/helpers/fileAPetition/create-test-paper-case';

describe('Petitioner views dashboard', () => {
  it('should display filing fee column', () => {
    createTestPaperCase({
      associatePetitionerWithUser: true,
      name: 'Tax Payer',
      petitionerEmail: 'petitioner@example.com',
    }).then(({ docketNumber }) => {
      loginAsPetitioner('petitioner@example.com');
      cy.get('[data-testid="case-list-table"]');
      cy.get('[data-testid="filingFee-sortable-button"]');
      cy.get(`[data-testid="${docketNumber}"]`)
        .find('[data-testid="petition-payment-status"]')
        .should('have.text', 'Pay now');
    });
  });
});
