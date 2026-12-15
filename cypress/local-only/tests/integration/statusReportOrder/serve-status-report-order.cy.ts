import { FORMATS, formatNow } from '@shared/business/utilities/DateHandler';
import {
  createFreshStatusReportCase,
  createFreshStatusReportCaseWithMessage,
} from '../../../support/statusReportOrder';
import {
  loginAsColvin,
  loginAsDocketClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { logout } from '../../../../helpers/authentication/logout';

type DraftOrder = {
  archived?: boolean;
  docketEntryId: string;
  eventCode?: string;
  isDraft?: boolean;
};

const openDraftOrderForDocketClerk = (
  docketNumber: string,
): Cypress.Chainable<JQuery<HTMLElement>> => {
  loginAsDocketClerk();
  cy.intercept('GET', `**/cases/${docketNumber}/docket-entries*`).as(
    'getCaseDocketEntries',
  );
  cy.visit(`/case-detail/${docketNumber}/draft-documents`);

  return cy
    .wait('@getCaseDocketEntries')
    .then(({ response }) => {
      const draftOrder = response?.body.docketEntries.find(
        (entry: DraftOrder) =>
          entry.isDraft && !entry.archived && entry.eventCode === 'O',
      );

      if (!draftOrder) {
        throw new Error(`No draft order found for case ${docketNumber}`);
      }

      return cy.visit(
        `/case-detail/${docketNumber}/documents/${draftOrder.docketEntryId}/add-court-issued-docket-entry`,
      );
    })
    .then(() =>
      cy
        .get('[data-testid="court-issued-document-type-search"]')
        .should('have.text', 'Order'),
    );
};

describe('serve status report order', () => {
  it('should serve status report order', () => {
    createFreshStatusReportCase().then(docketNumber => {
      loginAsColvin();
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-document-view').click();
      cy.contains('Status Report').click();
      cy.get('[data-testid="status-report-order-button"]').click();
      cy.get('#order-type-status-report').check({ force: true });
      cy.get('#status-report-due-date-picker').type(
        formatNow(FORMATS.MMDDYYYY),
      );
      cy.get('[data-testid="save-draft-button"]').click();
      cy.get('[data-testid="sign-pdf-canvas"]').click();
      cy.get('[data-testid="save-signature-button"]').click();
      cy.contains('Order updated.').should('exist');
      logout();

      return openDraftOrderForDocketClerk(docketNumber).then(() => {
        cy.get('[data-testid="service-stamp-Served"]').click({ force: true });
        cy.intercept('POST', '**/file-and-serve-court-issued-docket-entry').as(
          'fileAndServeCourtIssuedDocument',
        );
        cy.get('[data-testid="serve-to-parties-btn"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.wait('@fileAndServeCourtIssuedDocument').then(({ response }) => {
          expect(response?.statusCode).to.be.within(200, 299);
        });
      });
    });
  });

  it('should serve status report order created from message workflow', () => {
    createFreshStatusReportCaseWithMessage().then(docketNumber => {
      loginAsColvin();
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-case-messages').click();
      cy.contains('a', 'Status Report').click();
      cy.get('[data-testid="status-report-order-button"]').click();
      cy.get('#order-type-status-report').check({ force: true });
      cy.get('#status-report-due-date-picker').type(
        formatNow(FORMATS.MMDDYYYY),
      );
      cy.get('[data-testid="save-draft-button"]').click();
      cy.get('[data-testid="sign-pdf-canvas"]').click();
      cy.get('[data-testid="save-signature-button"]').click();
      cy.contains('Order updated.').should('exist');
      logout();

      return openDraftOrderForDocketClerk(docketNumber).then(() => {
        cy.get('[data-testid="service-stamp-Served"]').click({ force: true });
        cy.intercept('POST', '**/file-and-serve-court-issued-docket-entry').as(
          'fileAndServeCourtIssuedDocument',
        );
        cy.get('[data-testid="serve-to-parties-btn"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.wait('@fileAndServeCourtIssuedDocument').then(({ response }) => {
          expect(response?.statusCode).to.be.within(200, 299);
        });
      });
    });
  });
});
