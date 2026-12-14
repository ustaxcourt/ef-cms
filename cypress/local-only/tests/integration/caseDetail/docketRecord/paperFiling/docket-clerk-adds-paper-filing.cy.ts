import { loginAsDocketClerk1 } from '../../../../../../helpers/authentication/login-as-helpers';
import { createAndServePaperPetition } from '../../../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { goToCase } from 'cypress/helpers/caseDetail/go-to-case';
import { attachFile } from 'cypress/helpers/file/upload-file';

/**
 * Given a case
 * When a docket clerk adds a paper filing that is not valid and attempts to serve it
 * Then they should see a validation error message
 */
describe('Docket clerk adding a paper filing', () => {
  it('should be alerted when the paper filing is not valid when they attempt to serve', () => {
    createAndServePaperPetition().then(({ docketNumber }) => {
      loginAsDocketClerk1();
      cy.get('[data-testid="docket-number-search-input"]').type(docketNumber);
    });

    cy.get('[data-testid="search-docket-number"]').click();
    cy.get('[data-testid="case-detail-menu-button"]').click();
    cy.get('[data-testid="menu-button-add-paper-filing"]').click();
    cy.get('[data-testid="save-and-serve"]').click();
    cy.get('[data-testid="error-alert"]').contains(
      'Please correct the following errors on the page',
    );
  });
  it('should set title properly for a notice', () => {
    const title = 'this is a title';
    const additionalInfo1 = 'add1';
    const additionalInfo2 = 'add2';
    createAndServePaperPetition().then(({ docketNumber }) => {
      loginAsDocketClerk1();
      goToCase(docketNumber);
      cy.get('[data-testid="case-detail-menu-button"]').click();
      cy.get('[data-testid="menu-button-add-paper-filing"]').click();

      cy.get(
        '[data-testid="primary-document-type-search"] .select-react-element__input',
      ).type('Notice');
      cy.get('.select-react-element__option')
        .contains(/^Notice$/)
        .click();

      cy.get('input#date-received-picker').type('11/01/2023');
      cy.get('input#free-text').type(title);
      cy.get('[data-testid="additional-info-1-textarea"]').type(
        additionalInfo1,
      );
      cy.get('[data-testid="additional-info-2-textarea"]').type(
        additionalInfo2,
      );
      cy.get('[data-testid="filed-by-option"]').contains('Petitioner').click();
      cy.get('[data-testid="upload-pdf-button"]').click();
      attachFile({
        filePath: 'sample.pdf',
        selector: 'input#primaryDocumentFile-file',
        selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
      });
      cy.get('[data-testid="save-and-serve"]').click();
      cy.get('[data-testid="confirm-modal-document-title"]').contains(
        `Notice ${title}`,
      );
      cy.get('[data-testid="modal-button-confirm"]').click();
      goToCase(docketNumber);
      cy.get('[data-testid="tab-docket-sub-record"]').click();
      cy.get('[data-testid="document-viewer-link-NOT"]').contains(
        `Notice ${title} ${additionalInfo1} ${additionalInfo2}`,
      );
    });
  });
});
