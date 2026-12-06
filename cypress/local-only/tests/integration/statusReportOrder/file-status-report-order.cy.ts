import {
  FORMATS,
  formatNow,
} from '../../../../../shared/src/business/utilities/DateHandler';
import {
  createFreshConsolidatedStatusReportCase,
  createFreshStatusReportCase,
  createFreshStatusReportCaseWithMessage,
  expectedPdfLines,
  getLastDraftOrderElementIndexFromDrafts,
  getStatusReportDocketEntry,
  selectAllOptionsInForm,
} from '../../../support/statusReportOrder';
import {
  loginAsAdc,
  loginAsColvin,
  loginAsColvinChambers,
} from '../../../../helpers/authentication/login-as-helpers';
import { retry } from '../../../../helpers/retry';

describe('file status report order', () => {
  const today = formatNow(FORMATS.MMDDYYYY);
  const formattedToday = formatNow(FORMATS.MONTH_DAY_YEAR);
  const firstPdfLineJustThisCase =
    'On July 8, 2025, a status report was filed (doc. no.';

  const openFreshStatusReportOrderForm = (
    login: () => void = loginAsColvin,
  ): Cypress.Chainable<{
    docketNumber: string;
    lastOrderIndex: number;
    statusReportIndex: number;
  }> => {
    return createFreshStatusReportCase().then(docketNumber => {
      login();
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-drafts').click();

      return getLastDraftOrderElementIndexFromDrafts().then(lastOrderIndex => {
        cy.get('#tab-docket-record').click();
        cy.get('#tab-document-view').click();

        return getStatusReportDocketEntry().then(
          ({ docketEntryId, index: statusReportIndex }) => {
            cy.get(`[data-entry-id="${docketEntryId}"]`).click();
            cy.get('[data-testid="status-report-order-button"]').click();

            return cy.wrap({
              docketNumber,
              lastOrderIndex,
              statusReportIndex,
            });
          },
        );
      });
    });
  };

  const openFreshConsolidatedStatusReportOrderForm = (
    numberOfMemberCases: number,
  ): Cypress.Chainable<{
    leadDocketNumber: string;
    memberDocketNumbers: string[];
    statusReportIndex: number;
  }> => {
    return createFreshConsolidatedStatusReportCase(numberOfMemberCases).then(
      group => {
        loginAsColvin();
        cy.visit(`/case-detail/${group.leadDocketNumber}`);
        cy.get('#tab-document-view').click();

        return getStatusReportDocketEntry().then(
          ({ docketEntryId, index: statusReportIndex }) => {
            cy.get(`[data-entry-id="${docketEntryId}"]`).click();
            cy.get('[data-testid="status-report-order-button"]').click();

            return cy.wrap({
              ...group,
              statusReportIndex,
            });
          },
        );
      },
    );
  };

  describe('judge', () => {
    describe('pdf preview', () => {
      it('should show a pdf preview when clicking preview pdf', () => {
        openFreshStatusReportOrderForm().then(() => {
          cy.get('[data-testid="preview-pdf-button"]').click();

          retry(() => {
            return cy.get('body').then(body => {
              return (
                body.find('#status-report-order-pdf-preview').children.length >
                1
              );
            });
          });
        });
      });
    });

    describe('additional order text fields', () => {
      const assertAdditionalOrderTextAreaCount = (count: number): void => {
        cy.get('.status-report-order-form')
          .find('textarea[id^="additional-order-text-array-"]')
          .should('have.length', count);
      };

      it('shows exactly one additional order text area by default', () => {
        openFreshStatusReportOrderForm();
        assertAdditionalOrderTextAreaCount(1);
      });

      it('removes an optional additional order text row that contains only whitespace after preview', () => {
        openFreshStatusReportOrderForm();
        assertAdditionalOrderTextAreaCount(1);
        cy.contains('button', 'Add additional order text').click();
        cy.get('.status-report-order-form')
          .find('#additional-order-text-array-1')
          .should('be.visible');
        cy.get('#additional-order-text-array-1').clear();
        cy.get('#additional-order-text-array-1').type('   ');
        cy.intercept('POST', '**/api/court-issued-order').as(
          'courtIssuedOrder',
        );
        cy.get('[data-testid="preview-pdf-button"]').click();
        cy.wait('@courtIssuedOrder');
        cy.get('.status-report-order-form')
          .find('#additional-order-text-array-1')
          .should('not.exist');
        assertAdditionalOrderTextAreaCount(1);
        cy.get('.status-report-order-form')
          .find('#additional-order-text-array-0')
          .should('have.value', '');
      });

      it('keeps optional rows with substantive text after preview', () => {
        openFreshStatusReportOrderForm();
        cy.contains('button', 'Add additional order text').click();
        cy.get('#additional-order-text-array-1').type(
          'Status report extra clause.',
        );
        cy.intercept('POST', '**/api/court-issued-order').as(
          'courtIssuedOrder',
        );
        cy.get('[data-testid="preview-pdf-button"]').click();
        cy.wait('@courtIssuedOrder');
        assertAdditionalOrderTextAreaCount(1);
        cy.get('#additional-order-text-array-0').should(
          'have.value',
          'Status report extra clause.',
        );
      });
    });

    describe('filing a status report order from document view', () => {
      it('should save unsigned draft when no options are selected', () => {
        openFreshStatusReportOrderForm().then(
          ({ lastOrderIndex, statusReportIndex }) => {
            cy.get('#jurisdiction-retained').should('be.disabled');
            cy.get('#jurisdiction-restored-to-general-docket').should(
              'be.disabled',
            );

            cy.get('#stricken-from-trial-sessions').check({ force: true });
            cy.get('#jurisdiction-retained').check({ force: true });
            cy.get('#stricken-from-trial-sessions').uncheck({ force: true });

            cy.get('#jurisdiction-retained').should('be.disabled');
            cy.get('#jurisdiction-restored-to-general-docket').should(
              'be.disabled',
            );

            cy.intercept('POST', '**/api/court-issued-order').as(
              'courtIssuedOrder',
            );
            cy.get('[data-testid="save-draft-button"]').click();

            cy.wait('@courtIssuedOrder').then(({ request }) => {
              expect(request.body.contentHtml).to.include(
                expectedPdfLines(statusReportIndex)[0],
              );
              expectedPdfLines(statusReportIndex)
                .slice(1)
                .forEach(pdfLine => {
                  expect(request.body.contentHtml).to.not.include(pdfLine);
                });
            });
            cy.contains('Apply Signature').should('exist');

            cy.get('[data-testid="sign-pdf-canvas"]').click();
            cy.get('[data-testid="save-signature-button"]').click();
            cy.get('#tab-drafts').click();

            getLastDraftOrderElementIndexFromDrafts().then(
              currentOrderIndex => {
                expect(lastOrderIndex).to.not.equal(currentOrderIndex);
              },
            );
          },
        );
      });

      it('should save signed draft when all options are selected', () => {
        openFreshStatusReportOrderForm().then(
          ({ lastOrderIndex, statusReportIndex }) => {
            selectAllOptionsInForm();

            cy.intercept('POST', '**/api/court-issued-order').as(
              'courtIssuedOrder',
            );
            cy.get('[data-testid="save-draft-button"]').click();

            cy.wait('@courtIssuedOrder').then(({ request }) => {
              expectedPdfLines(statusReportIndex).forEach(pdfLine => {
                expect(request.body.contentHtml).to.include(pdfLine);
              });
            });

            cy.contains('Apply Signature').should('exist');
            cy.get('[data-testid="skip-signature-button"]').click();
            cy.get('#tab-drafts').click();

            getLastDraftOrderElementIndexFromDrafts().then(
              currentOrderIndex => {
                expect(lastOrderIndex).to.not.equal(currentOrderIndex);
              },
            );
          },
        );
      });

      it('should save draft with multiple additional order text clauses', () => {
        openFreshStatusReportOrderForm();
        cy.get('#order-type-status-report').check({ force: true });
        cy.get('#status-report-due-date-picker').type(today);
        cy.get('#additional-order-text-array-0').type('First added clause');
        cy.contains('button', 'Add additional order text').click();
        cy.get('#additional-order-text-array-1').type('Second added clause');

        cy.intercept('POST', '**/api/court-issued-order').as(
          'courtIssuedOrder',
        );
        cy.get('[data-testid="save-draft-button"]').click();

        cy.wait('@courtIssuedOrder').then(({ request }) => {
          expect(request.body.contentHtml).to.include(
            'ORDERED that First added clause. It is further',
          );
          expect(request.body.contentHtml).to.include(
            'ORDERED that Second added clause.',
          );
        });
      });

      it('should save draft when order type is "Status Report or Stipulated Decision"', () => {
        openFreshStatusReportOrderForm().then(({ statusReportIndex }) => {
          const secondPdfLine = `ORDERED that the parties shall file a status report or proposed stipulated decision by ${formattedToday}`;

          cy.get('#order-type-or-stipulated-decision').check({ force: true });
          cy.get('#status-report-due-date-picker').type(today);

          cy.intercept('POST', '**/api/court-issued-order').as(
            'courtIssuedOrder',
          );
          cy.get('[data-testid="save-draft-button"]').click();

          cy.wait('@courtIssuedOrder').then(({ request }) => {
            expect(request.body.contentHtml).to.include(
              expectedPdfLines(statusReportIndex)[0],
            );
            expect(request.body.contentHtml).to.include(secondPdfLine);
            expect(request.body.contentHtml).to.not.include(
              expectedPdfLines(statusReportIndex)[1],
            );
          });
          cy.contains('Apply Signature').should('exist');
        });
      });

      it('should save draft when jurisdiction is "Restored to the general docket"', () => {
        openFreshStatusReportOrderForm().then(({ statusReportIndex }) => {
          const restoredJurisdictionLine =
            'ORDERED that this case is restored to the general docket.';

          cy.get('#jurisdiction-restored-to-general-docket').check({
            force: true,
          });

          cy.intercept('POST', '**/api/court-issued-order').as(
            'courtIssuedOrder',
          );
          cy.get('[data-testid="save-draft-button"]').click();

          cy.wait('@courtIssuedOrder').then(({ request }) => {
            expect(request.body.contentHtml).to.include(
              expectedPdfLines(statusReportIndex)[0],
            );
            expect(request.body.contentHtml).to.include(
              restoredJurisdictionLine,
            );
            expect(request.body.contentHtml).to.not.include(
              expectedPdfLines(statusReportIndex)[3],
            );
          });
          cy.contains('Apply Signature').should('exist');
        });
      });

      it('should save draft with all case docket numbers on PDF when issue order is "All cases in this group"', () => {
        openFreshConsolidatedStatusReportOrderForm(3).then(
          ({ leadDocketNumber, memberDocketNumbers, statusReportIndex }) => {
            cy.intercept('POST', '**/api/court-issued-order').as(
              'courtIssuedOrder',
            );
            cy.get('[data-testid="save-draft-button"]').click();

            cy.wait('@courtIssuedOrder').then(({ request }) => {
              expect(request.body.addedDocketNumbers).to.have.members([
                leadDocketNumber,
                ...memberDocketNumbers,
              ]);
              expect(request.body.contentHtml).to.include(
                `On July 8, 2025, a status report was filed (lead case doc. no. ${statusReportIndex}). For cause, it is`,
              );
              expect(request.body.contentHtml).not.to.include(
                firstPdfLineJustThisCase,
              );
            });
            cy.contains('Apply Signature').should('exist');
          },
        );
      });

      it('should save draft with just lead case docket number on PDF when issue order is "Just this case"', () => {
        openFreshConsolidatedStatusReportOrderForm(3).then(
          ({ leadDocketNumber, statusReportIndex }) => {
            cy.get('#just-this-case').click({ force: true });

            cy.intercept('POST', '**/api/court-issued-order').as(
              'courtIssuedOrder',
            );
            cy.get('[data-testid="save-draft-button"]').click();

            cy.wait('@courtIssuedOrder').then(({ request }) => {
              expect(request.body.addedDocketNumbers).to.have.length(0);
              expect(request.body.contentHtml).to.include(
                expectedPdfLines(statusReportIndex)[0],
              );
              expect(request.body.contentHtml).not.to.include(
                'lead case doc. no.',
              );
              expect(request.body.docketNumber).to.equal(leadDocketNumber);
            });
            cy.contains('Apply Signature').should('exist');
          },
        );
      });
    });

    describe('filing a status report order from message view', () => {
      it('should be able to create signed order from messages and redirects to messages tab', () => {
        createFreshStatusReportCaseWithMessage().then(docketNumber => {
          loginAsColvin();
          cy.visit(`/case-detail/${docketNumber}`);

          cy.get('#tab-case-messages').click();
          cy.contains('a', 'Status Report').click();
          cy.get('[data-testid="status-report-order-button"]').click();
          cy.get('#order-type-status-report').check({ force: true });
          cy.get('#status-report-due-date-picker').type(today);
          cy.get('[data-testid="save-draft-button"]').click();
          cy.contains('Apply Signature').should('exist');
          cy.get('[data-testid="sign-pdf-canvas"]').click();
          cy.get('[data-testid="save-signature-button"]').click();

          cy.contains('Order updated.').should('exist');
          cy.url().should(
            'include',
            `messages/${docketNumber}/message-detail/`,
          );
          cy.contains('.attachment-viewer-button', 'Order').should('exist');
        });
      });
    });
  });

  describe('chambers', () => {
    describe('filing a status report order from document view', () => {
      it('should save draft when all options are selected', () => {
        openFreshStatusReportOrderForm(loginAsColvinChambers);
        selectAllOptionsInForm();

        cy.get('[data-testid="save-draft-button"]').click();

        cy.contains('Apply Signature').should('exist');
      });
    });
  });

  describe('adc', () => {
    describe('filing a status report order from document view', () => {
      it('should save draft when all options are selected', () => {
        openFreshStatusReportOrderForm(loginAsAdc);
        selectAllOptionsInForm();

        cy.get('[data-testid="save-draft-button"]').click();

        cy.contains('Apply Signature').should('exist');
      });
    });
  });
});
