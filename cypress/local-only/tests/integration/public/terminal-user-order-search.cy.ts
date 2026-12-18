import {
  navigateTo as navigateToDashboard,
  searchForCaseByDocketNumber,
} from '../../../support/pages/public/advanced-search';
import {
  addOrderToDocketEntry,
  createOrder,
} from '../../../../helpers/caseDetail/docketRecord/courtIssuedFiling/create-order-and-decision';
import { loginAsDocketClerk } from '../../../../helpers/authentication/login-as-helpers';
import { selectTypeaheadInput } from '../../../../helpers/components/typeAhead/select-typeahead-input';
import { attachFile } from '../../../../helpers/file/upload-file';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { assertExists, retry } from '../../../../helpers/retry';

describe('Terminal user', () => {
  after(() => {
    cy.task('setAllowedTerminalIpAddresses', []);
  });

  it('Terminal User can search and view non-sealed Orders using Order Search', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        loginAsDocketClerk();
        goToCase(docketNumber);
        createOrder({
          contents: "welcome' & flavortown.",
          title: 'a title testing',
        });
        addOrderToDocketEntry();
        goToCase(docketNumber);

        cy.task('setAllowedTerminalIpAddresses', ['localhost']).then(() => {
          navigateToDashboard();
          cy.get('[data-testid="order-search-tab"]').click();
          cy.get('[data-testid="keyword-search-input"]').type(
            'a title testing',
          );

          retry(() => {
            cy.get(
              '[data-testid="submit-order-advanced-search-button"]',
            ).click();
            return assertExists(
              '[data-testid="advanced-document-search-results-table"]',
            );
          });

          cy.get('table[data-testid="advanced-document-search-results-table"]')
            .should('contain', 'a title testing')
            .and('contain', docketNumber);
        });
      },
    );
  });

  it('Terminal User can search and view non-sealed Opinions', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        const opinionTitle = 'a title testing opinion';

        loginAsDocketClerk();
        goToCase(docketNumber);
        cy.get('[data-testid="case-detail-menu-button"]').click();
        cy.get('[data-testid="menu-button-upload-pdf"]').click();
        cy.get('[data-testid="upload-description"]').type(opinionTitle);
        attachFile({
          filePath: '../../helpers/file/sample.pdf',
          selector: '[data-testid="primary-document-file"]',
          selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
        });
        cy.get('[data-testid="save-uploaded-pdf-button"]').click();
        cy.get('[data-testid="add-court-issued-docket-entry-button"]').click();
        selectTypeaheadInput(
          'court-issued-document-type-search',
          'Summary Opinion',
        );
        cy.get('body')
          .find('[data-testid="judge-select"]')
          .then($el => $el.length && cy.wrap($el.first()).select('Ashford'));
        cy.get('[data-testid="serve-to-parties-btn"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.get('[data-testid="print-paper-service-done-button"]').click();

        cy.task('setAllowedTerminalIpAddresses', ['localhost']).then(() => {
          navigateToDashboard();
          cy.get('[data-testid="opinion-search-tab"]').click();
          cy.get('[data-testid="keyword-search-input"]').type(opinionTitle);

          retry(() => {
            cy.get('[data-testid="advanced-search-button"]').click();
            return assertExists(
              `[data-testid="docket-number-link-${docketNumber}"]`,
            );
          });

          cy.get(
            'table[data-testid="advanced-document-search-results-table"] tbody tr',
          )
            .first()
            .within(() => {
              cy.get(
                `[data-testid="docket-number-link-${docketNumber}"]`,
              ).should('exist');
              cy.contains('td', 'Summary Opinion').should('exist');
            });
        });
      },
    );
  });

  it('Terminal User cannot search for a sealed case', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        loginAsDocketClerk();
        goToCase(docketNumber);
        cy.get('[data-testid="tab-case-information"] > .button-text').click();
        cy.get('[data-testid="seal-case-button"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        cy.task('setAllowedTerminalIpAddresses', ['localhost']).then(() => {
          navigateToDashboard();
          searchForCaseByDocketNumber(docketNumber);
          cy.contains(
            'This case is sealed and not accessible to the public.',
          ).should('be.visible');
        });
      },
    );
  });

  it('Terminal User searches for a sealed Order; Sealed Order does not display in Order Search Results', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        const orderTitle = 'a sealed order';

        loginAsDocketClerk();
        goToCase(docketNumber);
        createOrder({ title: orderTitle });
        addOrderToDocketEntry();
        goToCase(docketNumber);
        cy.get('[data-testid="docket-record-table"]').should('exist');

        cy.contains('#docket-record-table tr', orderTitle)
          .find('[data-testid^="seal-docket-entry-button-"]')
          .click();
        cy.get('[data-testid="seal-docket-entry-modal"]').should('exist');
        cy.get('#docket-entry-sealed-to-public').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.get('[data-testid="loading-overlay"]').should('not.exist');

        cy.task('setAllowedTerminalIpAddresses', ['localhost']).then(() => {
          navigateToDashboard();
          cy.get('[data-testid="order-search-tab"]').click();
          cy.get('[data-testid="keyword-search-input"]').type(orderTitle);
          cy.get('#docket-number').type(docketNumber);

          retry(() => {
            cy.get(
              '[data-testid="submit-order-advanced-search-button"]',
            ).click();
            return assertExists('#no-search-results');
          });

          cy.get('#no-search-results').should('be.visible');
          cy.get(`[data-testid="docket-number-link-${docketNumber}"]`).should(
            'not.exist',
          );
        });
      },
    );
  });
});
