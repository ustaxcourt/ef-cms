import { goToCase } from '../../../../../../helpers/caseDetail/go-to-case';
import { loginAsDocketClerk1 } from '../../../../../../helpers/authentication/login-as-helpers';
import { createAndServePaperFiling } from 'cypress/helpers/caseDetail/docketRecord/paperFiling/create-and-serve-paper-filing';
import { createDocketEntryAffectingOrderOnConsolidatedCase } from 'cypress/helpers/caseDetail/docketRecord/courtIssuedFiling/create-docket-entry-affecting-order';
import { createAndServeConsolidatedGroup } from 'cypress/helpers/fileAPetition/create-consolidated-case-group';

describe('Docket clerk creates an order affecting other docket entries', function () {
  let leadCase: string;

  beforeEach(() => {
    return createAndServeConsolidatedGroup({
      navigateToCase: false,
      includeApwDocument: false,
    }).then(({ leadDocketNumber }) => {
      leadCase = leadDocketNumber;
      loginAsDocketClerk1();
      goToCase(leadCase);
    });
  });

  it('should create an order to grant a motion with a link to said motion', () => {
    const orderTitle = 'Order to grant motion';
    const disposition = 'GRANTED';
    const displayedDisposition = 'GRANTING';

    // create motion on lead case
    createAndServePaperFiling({
      dateReceived: '10/23/2025', // use this as fileBy date on order later
      documentType: 'Motion for a New Trial',
      isPaperCase: false,
    }).then(({ docketEntryId }) => {
      // Now check if new motion was added
      goToCase(leadCase);
      cy.get('#tab-docket-record').click();
      cy.get(`[data-testid="${docketEntryId}"]`).should('exist');
      cy.get(`[data-testid="${docketEntryId}"]`)
        .find('td')
        .eq(1)
        .then($td => {
          const motionIndex = $td.text().trim();
          cy.wrap(motionIndex).as('motionIndex');
        });
      // create order and apply to lead case motion
      cy.get('@motionIndex').then(motionIndex => {
        createDocketEntryAffectingOrderOnConsolidatedCase(
          orderTitle,
          motionIndex,
          disposition,
        ).then(({ docketEntryId: orderDocketEntryId }) => {
          goToCase(leadCase);
          cy.get('#tab-docket-record').click();
          cy.get(`[data-testid="${orderDocketEntryId}"]`)
            .find('td')
            .eq(5)
            .then($td => {
              cy.get('@motionIndex').then(motionIndex => {
                expect($td.text().trim()).to.contain(
                  `${displayedDisposition} #${motionIndex}`,
                );
              });
            });
        });
      });
    });
  });
});
