import {
  FORMATS,
  formatNow,
} from '../../../../../shared/src/business/utilities/DateHandler';
import { loginAsDocketClerk1 } from '../../../../helpers/authentication/login-as-helpers';
import { createAndServePaperPetition } from 'cypress/helpers/fileAPetition/create-and-serve-paper-petition';
import { goToCase } from 'cypress/helpers/caseDetail/go-to-case';
import path from 'path';

describe('Pending report', () => {
  const downloadsFolder = Cypress.config('downloadsFolder');

  describe('View pending report', () => {
    it('should navigate to the pending report, select chief judge from the dropdown, verify the results, export said results as csv, and navigate to the pending report pdf page', () => {
      const fileName = `Pending Report - Chief Judge ${formatNow(FORMATS.MMDDYYYY_UNDERSCORED)}.csv`;

      loginAsDocketClerk1();

      cy.get('[data-testid="dropdown-select-report"]').click();
      cy.get('[data-testid="select-pending-report"]').click();
      cy.get('[data-testid="dropdown-select-judge"]').select('Chief Judge');

      const headerTitles = [
        'Docket No.',
        'No.',
        'Filed Date',
        'Case Title',
        'Filings and Proceedings',
        'Case Status',
      ];

      cy.get('[data-testid$="-sortable-button"]').each((header, index) => {
        cy.wrap(header.children('.margin-right-1')).should(
          'contain.text',
          headerTitles[index],
        );
      });

      cy.get('th').eq(7).should('contain.text', 'Judge');

      cy.get('[data-testid="export-pending-report"]').click();
      cy.readFile(path.join(downloadsFolder, fileName));
      cy.get('[data-testid="print-pending-report"]').click();
      cy.get('[data-testid="preview-pdf').should('exist');
    });
  });

  describe('Remove pending report item', () => {
    it('should remove a pending item and keep it absent after reloading the case', () => {
      createAndServePaperPetition({ includeApwDocument: true }).then(
        ({ docketNumber }) => {
          loginAsDocketClerk1();
          goToCase(docketNumber);
          cy.get('[data-testid="tab-tracked-items"]').click();
          cy.get('[data-testid="pending-report-tab"]').click();

          cy.get(
            '[data-testid="pending-items-table"] .pending-item-row',
          ).should('have.length', 1);
          cy.intercept(
            'DELETE',
            `**/cases/${docketNumber}/remove-pending/*`,
          ).as('removePendingItem');
          cy.get('[data-testid="remove-pending-item-button-0"]').click();
          cy.get('[data-testid="modal-confirm"]').click();
          cy.wait('@removePendingItem')
            .its('response.statusCode')
            .should('eq', 200);

          cy.get(
            '[data-testid="pending-items-table"] .pending-item-row',
          ).should('not.exist');
          cy.contains('There is nothing pending.').should('be.visible');

          cy.intercept('GET', `**/cases/${docketNumber}*`).as(
            'getCaseAfterReload',
          );
          cy.reload();
          cy.wait('@getCaseAfterReload')
            .its('response.statusCode')
            .should('eq', 200);
          cy.get('[data-testid="tab-tracked-items"]').click();
          cy.get('[data-testid="pending-report-tab"]').click();
          cy.get(
            '[data-testid="pending-items-table"] .pending-item-row',
          ).should('not.exist');
          cy.contains('There is nothing pending.').should('be.visible');
        },
      );
    });
  });
});
