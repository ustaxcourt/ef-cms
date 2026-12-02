import {
  loginAsPrivatePractitioner,
  loginAsDocketClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { petitionsClerkServesPetition } from '../../../../helpers/documentQC/petitionsclerk-serves-petition';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { checkA11y } from '../../../support/generalCommands/checkA11y';

describe('Edit Docket Entry - Docket Clerk Accessibility', () => {
  beforeEach(() => {
    Cypress.session.clearCurrentSessionData();
  });
  describe('When editing notice of receipt of petition', () => {
    it('should be free of a11y issues', () => {
      loginAsPrivatePractitioner();
      externalUserCreatesElectronicCase().then(docketNumber => {
        petitionsClerkServesPetition(docketNumber);
        loginAsDocketClerk();
        goToCase(docketNumber);
        cy.get('[data-testid="edit-NOTR"]').click();
        cy.get('#additional-info').should('be.visible');
        checkA11y();
      });
    });
  });
});
