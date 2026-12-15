import {
  FORMATS,
  formatNow,
} from '../../../../../shared/src/business/utilities/DateHandler';
import {
  createFreshScheduledStatusReportCase,
  createFreshScheduledStatusReportCaseWithMessage,
  expectedPdfLines,
  getLastDraftOrderElementFromDrafts,
  getLastDraftOrderElementIndexFromDrafts,
  getStatusReportDocketEntry,
  selectAllOptionsInForm,
} from '../../../support/statusReportOrder';
import { loginAsColvin } from '../../../../helpers/authentication/login-as-helpers';

describe('edit status report order', () => {
  let docketNumber = '';

  const setupFreshCase = (
    createCase: () => Cypress.Chainable<string>,
  ): Cypress.Chainable<void> => {
    return createCase().then(createdDocketNumber => {
      docketNumber = createdDocketNumber;
      loginAsColvin();
      cy.visit(`/case-detail/${docketNumber}`);
    });
  };

  const openStatusReportOrderFromDocumentView =
    (): Cypress.Chainable<number> => {
      cy.get('#tab-document-view').click();

      return getStatusReportDocketEntry().then(
        ({ docketEntryId, index: statusReportIndex }) => {
          cy.get(`[data-entry-id="${docketEntryId}"]`).click();
          cy.get('[data-testid="status-report-order-button"]').click();
          return cy.wrap(statusReportIndex);
        },
      );
    };

  const openStatusReportOrderFromMessageView = (): void => {
    cy.get('#tab-case-messages').click();
    cy.contains('a', 'Status Report').click();
    cy.get('[data-testid="status-report-order-button"]').click();
  };

  const fillOrderWithExpectedExistingValues = (): void => {
    cy.get('#order-type-status-report').check({ force: true });
    cy.get('#status-report-due-date-picker').type(formatNow(FORMATS.MMDDYYYY));
    cy.get('#stricken-from-trial-sessions').check({ force: true });
    cy.get('#jurisdiction-retained').check({ force: true });
    cy.get('#additional-order-text-array-0').type('Test');
  };

  const saveOrderAsSignedOrUnsigned = (signed: boolean): void => {
    cy.get('[data-testid="save-draft-button"]').click();
    cy.contains('Apply Signature').should('exist');

    if (signed) {
      cy.get('[data-testid="sign-pdf-canvas"]').click();
      cy.get('[data-testid="save-signature-button"]').click();
    } else {
      cy.get('[data-testid="skip-signature-button"]').click();
    }
  };

  describe('editing a status report order from drafts document view', () => {
    beforeEach(() => {
      return setupFreshCase(createFreshScheduledStatusReportCase);
    });

    it('should load existing unsigned order', () => {
      openStatusReportOrderFromDocumentView().then(() => {
        fillOrderWithExpectedExistingValues();
        saveOrderAsSignedOrUnsigned(false);
      });

      cy.get('#tab-drafts').click();
      getLastDraftOrderElementFromDrafts().click();
      cy.get('[data-testid="draft-edit-button-not-signed"]').click();

      cy.get('[data-testid="status-report-order-pdf-preview"]').should(
        'not.be.empty',
      );

      cy.get('#order-type-status-report').should('be.checked');
      cy.get('#status-report-due-date-picker').should($el => {
        expect($el.val()).to.equal(formatNow(FORMATS.MMDDYYYY));
      });
      cy.get('#stricken-from-trial-sessions').should('be.checked');
      cy.get('#jurisdiction-retained').should('be.checked');
      cy.get('#additional-order-text-array-0').should('have.value', 'Test');
    });

    it('should load existing signed order', () => {
      openStatusReportOrderFromDocumentView().then(() => {
        fillOrderWithExpectedExistingValues();
        saveOrderAsSignedOrUnsigned(true);
      });

      cy.get('#tab-drafts').click();
      getLastDraftOrderElementFromDrafts().click();
      cy.get('[data-testid="edit-order-button"]').click();
      cy.get('[data-testid="modal-button-confirm"]').click();

      cy.get('[data-testid="status-report-order-pdf-preview"]').should(
        'not.be.empty',
      );

      cy.get('#order-type-status-report').should('be.checked');
      cy.get('#status-report-due-date-picker').invoke('val').should('exist');
      cy.get('#stricken-from-trial-sessions').should('be.checked');
      cy.get('#jurisdiction-retained').should('be.checked');
      cy.get('#additional-order-text-array-0').should('have.value', 'Test');

      cy.get('#status-report-due-date-picker').clear();
      cy.get('#status-report-due-date-picker').type(
        formatNow(FORMATS.MMDDYYYY),
      );
      cy.get('[data-testid="save-draft-button"]').click();
      cy.get('[data-testid="sign-pdf-canvas"]').click();
      cy.get('[data-testid="save-signature-button"]').click();
    });

    it('should be able to save edited status report order without duplicates', () => {
      openStatusReportOrderFromDocumentView().then(statusReportIndex => {
        selectAllOptionsInForm();
        cy.get('[data-testid="save-draft-button"]').click();
        cy.contains('Apply Signature').should('exist');
        cy.get('[data-testid="skip-signature-button"]').click();

        cy.get('#tab-drafts').click();
        getLastDraftOrderElementIndexFromDrafts().then(
          orderIndexAfterCreate => {
            getLastDraftOrderElementFromDrafts().click();

            cy.get('[data-testid="draft-edit-button-not-signed"]').click();
            cy.get('#stricken-from-trial-sessions').uncheck({ force: true });

            cy.intercept('POST', '**/api/court-issued-order').as(
              'courtIssuedOrder',
            );
            cy.get('[data-testid="save-draft-button"]').click();

            cy.wait('@courtIssuedOrder').then(({ request }) => {
              expectedPdfLines(statusReportIndex).forEach((pdfLine, index) => {
                if (index === 2 || index === 3) {
                  expect(request.body.contentHtml).to.not.include(pdfLine);
                } else {
                  expect(request.body.contentHtml).to.include(pdfLine);
                }
              });
            });
            cy.contains('Apply Signature').should('exist');

            cy.get('[data-testid="skip-signature-button"]').click();
            cy.get('#tab-drafts').click();
            getLastDraftOrderElementIndexFromDrafts().then(
              currentOrderIndex => {
                expect(currentOrderIndex).to.equal(orderIndexAfterCreate);
              },
            );
          },
        );
      });
    });
  });

  describe('editing a status report order from message view', () => {
    beforeEach(() => {
      return setupFreshCase(createFreshScheduledStatusReportCaseWithMessage);
    });

    it('should load existing unsigned order', () => {
      openStatusReportOrderFromMessageView();
      fillOrderWithExpectedExistingValues();
      saveOrderAsSignedOrUnsigned(false);
      cy.contains('.attachment-viewer-button', 'Order').click();
      cy.get('[data-testid="edit-unsigned-document-button"]').click();

      cy.get('[data-testid="status-report-order-pdf-preview"]').should(
        'not.be.empty',
      );

      cy.get('#order-type-status-report').should('be.checked');
      cy.get('#status-report-due-date-picker').should($el => {
        expect($el.val()).to.equal(formatNow(FORMATS.MMDDYYYY));
      });
      cy.get('#stricken-from-trial-sessions').should('be.checked');
      cy.get('#jurisdiction-retained').should('be.checked');
      cy.get('#additional-order-text-array-0').should('have.value', 'Test');
    });

    it('should load existing signed order', () => {
      openStatusReportOrderFromMessageView();
      fillOrderWithExpectedExistingValues();
      saveOrderAsSignedOrUnsigned(true);
      cy.contains('.attachment-viewer-button', 'Order').click();
      cy.get('[data-testid="edit-signed-document-button"]').click();
      cy.get('[data-testid="modal-button-confirm"]').click();

      cy.get('[data-testid="status-report-order-pdf-preview"]').should(
        'not.be.empty',
      );

      cy.get('#order-type-status-report').should('be.checked');
      cy.get('#status-report-due-date-picker').invoke('val').should('exist');
      cy.get('#stricken-from-trial-sessions').should('be.checked');
      cy.get('#jurisdiction-retained').should('be.checked');
      cy.get('#additional-order-text-array-0').should('have.value', 'Test');

      cy.get('#status-report-due-date-picker').clear();
      cy.get('#status-report-due-date-picker').type(
        formatNow(FORMATS.MMDDYYYY),
      );
      cy.get('[data-testid="save-draft-button"]').click();
      cy.get('[data-testid="sign-pdf-canvas"]').click();
      cy.get('[data-testid="save-signature-button"]').click();
    });

    it('should redirect to messages tab upon saving signed status report order', () => {
      openStatusReportOrderFromMessageView();
      fillOrderWithExpectedExistingValues();
      saveOrderAsSignedOrUnsigned(true);
      cy.contains('.attachment-viewer-button', 'Order').click();
      cy.get('[data-testid="edit-signed-document-button"]').click();
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.get('#status-report-due-date-picker').clear();
      cy.get('#status-report-due-date-picker').type(
        formatNow(FORMATS.MMDDYYYY),
      );

      cy.get('[data-testid="save-draft-button"]').click();
      cy.contains('Apply Signature').should('exist');
      cy.get('[data-testid="sign-pdf-canvas"]').click();
      cy.get('[data-testid="save-signature-button"]').click();

      cy.url().should('contain', `messages/${docketNumber}/message-detail`);
      cy.contains('.attachment-viewer-button', 'Order').should('exist');
    });

    it('should redirect to messages tab upon saving unsigned status report order', () => {
      openStatusReportOrderFromMessageView();
      fillOrderWithExpectedExistingValues();
      saveOrderAsSignedOrUnsigned(false);
      cy.contains('.attachment-viewer-button', 'Order').click();
      cy.get('[data-testid="edit-unsigned-document-button"]').click();

      cy.get('#status-report-due-date-picker').clear();
      cy.get('#status-report-due-date-picker').type(
        formatNow(FORMATS.MMDDYYYY),
      );
      cy.get('[data-testid="save-draft-button"]').click();

      cy.contains('Apply Signature').should('exist');
      cy.get('[data-testid="skip-signature-button"]').click();

      cy.url().should('contain', `messages/${docketNumber}/message-detail`);
    });
  });
});
