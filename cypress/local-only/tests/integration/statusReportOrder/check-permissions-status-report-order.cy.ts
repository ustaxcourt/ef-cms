import { FORMATS, formatNow } from '@shared/business/utilities/DateHandler';
import {
  createFreshStatusReportCase,
  createFreshStatusReportCaseWithMessage,
  getStatusReportDocketEntry,
  getStatusReportMessageId,
} from '../../../support/statusReportOrder';
import {
  loginAsColvin,
  loginAsDocketClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { getLastDraftOrderElementFromDrafts } from '../../../support/statusReportOrder';

describe('check permissions for status report order', () => {
  it('docket clerk should not be able to create status report order', () => {
    createFreshStatusReportCase().then(docketNumber => {
      loginAsDocketClerk();
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-document-view').click();
      getStatusReportDocketEntry().then(({ docketEntryId }) => {
        cy.get(`[data-entry-id="${docketEntryId}"]`).click();
      });

      cy.get('[data-testid="order-button"]').should('not.exist');
    });
  });

  it('docket clerk should not be able to edit a status report order in the status report order form', () => {
    createFreshStatusReportCase().then(docketNumber => {
      loginAsColvin();
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-document-view').click();
      getStatusReportDocketEntry().then(({ docketEntryId }) => {
        cy.get(`[data-entry-id="${docketEntryId}"]`).click();
      });
      cy.get('[data-testid="status-report-order-button"]').click();
      cy.get('#order-type-status-report').check({ force: true });
      cy.get('#status-report-due-date-picker').type(
        formatNow(FORMATS.MMDDYYYY),
      );
      cy.get('[data-testid="save-draft-button"]').click();
      cy.get('[data-testid="skip-signature-button"]').click();

      loginAsDocketClerk();
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-drafts').click();
      getLastDraftOrderElementFromDrafts().click();

      cy.get('#draft-edit-button-not-signed').should('not.exist');
    });
  });

  it('docket clerk should not be able to view status report order route', () => {
    createFreshStatusReportCaseWithMessage().then(docketNumber => {
      loginAsDocketClerk();
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-document-view').click();

      getStatusReportDocketEntry().then(({ docketEntryId, index }) => {
        return getStatusReportMessageId().then(messageId => {
          const statusReportFilingDateIso = formatNow(FORMATS.ISO).slice(0, 10);
          const routes = [
            `/case-detail/${docketNumber}/documents/${docketEntryId}/status-report-order-create?statusReportFilingDate=${statusReportFilingDateIso}&statusReportIndex=${index}`,
            `/case-detail/${docketNumber}/documents/${docketEntryId}/status-report-order-edit`,
            `/messages/${docketNumber}/message-detail/${messageId}/${docketEntryId}/status-report-order-create?statusReportFilingDate=${statusReportFilingDateIso}&statusReportIndex=${index}`,
            `/messages/${docketNumber}/message-detail/${messageId}/${docketEntryId}/status-report-order-create`,
          ];

          routes.forEach(route => {
            cy.visit(route);
            cy.contains('Error 404').should('exist');
          });
        });
      });
    });
  });
});
