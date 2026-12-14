import { loginAsColvin } from 'cypress/helpers/authentication/login-as-helpers';
import { createOrderAndDecision } from '../../../../../../helpers/caseDetail/docketRecord/courtIssuedFiling/create-order-and-decision';
import { goToCase } from '../../../../../../helpers/caseDetail/go-to-case';
import { createAndServePaperPetition } from '../../../../../../helpers/fileAPetition/create-and-serve-paper-petition';

describe('Judge Draft Order or Notice', () => {
  let docketNumber: string;

  beforeEach(() => {
    return createAndServePaperPetition().then(
      ({ docketNumber: createdDocketNumber }) => {
        docketNumber = createdDocketNumber;
        loginAsColvin();
        goToCase(docketNumber);
      },
    );
  });

  describe('Bug Fixes', () => {
    it('should allow judge to edit order that has had a signature removed', () => {
      createOrderAndDecision();
      cy.get('[data-testid="remove-signature-docket-entry-button"]').click();
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.get('[data-testid="draft-edit-button-not-signed"]').click();
      cy.get('[data-testid="save-order-button"]').should('exist');
    });
  });
});
