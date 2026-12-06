import { loginAsTrialClerk } from '../../../../helpers/authentication/login-as-helpers';
import { createTrialSession } from '../../../../helpers/trialSession/create-trial-session';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';

describe('New Minute Sheet for Unscheduled Cases', () => {
  it('should create minute sheet for unscheduled case and show it in the list', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        createTrialSession().then(({ trialSessionId }) => {
          cy.visit(`/trial-session-detail/${trialSessionId}`);
          cy.get('[data-testid="set-calendar-button"]').click();
          cy.get('[data-testid="modal-button-confirm"]').click();

          loginAsTrialClerk();
          cy.visit(`/trial-session-detail/${trialSessionId}`);

          cy.get('[data-testid="new-minute-sheet-button"]').click();

          cy.get('[data-testid="confirm-modal-header"]').should(
            'contain',
            'New Minutes Sheet',
          );

          cy.get('[data-testid="new-minute-sheet-docket-number-input"]').type(
            docketNumber,
          );
          cy.get('[data-testid="new-minute-sheet-search-button"]').click();

          cy.get('[data-testid="new-minute-sheet-case-checkbox"]').should(
            'exist',
          );
          cy.get('[data-testid="new-minute-sheet-case-checkbox"]').check({
            force: true,
          });

          cy.get('[data-testid="modal-confirm"]').click();

          cy.url().should('include', '/minutes');

          cy.intercept('PUT', '**/trial-sessions/minutes').as(
            'autosaveMinutes',
          );
          cy.get('[data-testid="courtReporter"]').type('Test Reporter');
          cy.get('[data-testid="courtReporter"]').blur();

          cy.wait('@autosaveMinutes')
            .its('response.statusCode')
            .should('eq', 200);

          cy.visit(`/trial-session-detail/${trialSessionId}`);

          cy.get('[data-testid="new-minute-sheet-button"]').click();

          cy.get(
            `[data-testid="edit-unscheduled-minute-${docketNumber}"]`,
          ).should('exist');

          cy.get(`[data-testid="edit-unscheduled-minute-${docketNumber}"] a`)
            .invoke('removeAttr', 'target')
            .click();
          cy.url().should('include', '/minutes');
          cy.url().should('include', docketNumber);
          cy.url().should('include', trialSessionId);
        });
      },
    );
  });
});
