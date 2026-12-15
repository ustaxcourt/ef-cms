import { FORMATS, formatNow } from '@shared/business/utilities/DateHandler';
import { createFreshScheduledConsolidatedStatusReportCase } from '../../../support/statusReportOrder';
import { loginAsColvin } from 'cypress/helpers/authentication/login-as-helpers';

describe('status report order on consolidated cases', () => {
  it('should verify when case is a lead consolidated with all cases is stricken from trial session and jurisdiction is restored', () => {
    const today = formatNow(FORMATS.MMDDYYYY);

    createFreshScheduledConsolidatedStatusReportCase(1).then(
      ({ leadDocketNumber }) => {
        judgeCreatesStatusReportOrder(today, leadDocketNumber);

        cy.intercept('POST', '**/api/court-issued-order').as(
          'courtIssuedOrder',
        );
        cy.get('[data-testid="preview-pdf-button"]').click();

        cy.wait('@courtIssuedOrder').then(({ request }) => {
          const html: string = request.body.contentHtml;
          expect(html).to.include('These consolidated cases are set for trial');
          expect(html).to.include('ORDERED that these cases are stricken');
          expect(html).to.include(
            'ORDERED that these cases are restored to the general docket',
          );
        });
      },
    );
  });
});

function judgeCreatesStatusReportOrder(
  today: string,
  docketNumber: string,
): void {
  loginAsColvin();

  cy.visit(`/case-detail/${docketNumber}`);
  cy.get('#tab-document-view').click();
  cy.contains('Status Report').click();
  cy.get('[data-testid="status-report-order-button"]').click();
  cy.get('[data-testid="order-type-status-report"]').check({ force: true });
  cy.get('#status-report-due-date-picker').type(today);
  cy.get('#stricken-from-trial-sessions').should('be.enabled');
  cy.get('#stricken-from-trial-sessions-label').click();
  cy.get('#stricken-from-trial-sessions').should('be.checked');
  cy.get('[data-testid="jurisdiction-restored-label"]').click();
  cy.get('#jurisdiction-restored-to-general-docket').check();
}
