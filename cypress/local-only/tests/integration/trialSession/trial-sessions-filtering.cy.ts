import {
  CASE_STATUS_TYPES,
  SESSION_STATUS_TYPES,
  SESSION_TYPES,
} from '../../../../../shared/src/business/entities/EntityConstants';
import { createTestTrialSession as createTrialSession } from '../../../../helpers/trialSession/create-test-trial-session';
import { loginAsPetitionsClerk1 } from '../../../../helpers/authentication/login-as-helpers';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { selectTypeaheadInput } from '../../../../helpers/components/typeAhead/select-typeahead-input';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';

describe('trial sessions filtering', () => {
  it('should filter trial sessions', () => {
    const trialLocation = 'Honolulu, Hawaii';
    const sessionType = SESSION_TYPES.small;
    const judge = 'Carluzzo';
    const startDate = '02/02/2233';
    const endDate = '02/03/2233';
    const proceedingType = 'In Person';

    loginAsPetitionsClerk1();
    cy.intercept('GET', 'http://localhost:4000/trial-sessions').as(
      'getTrialSessions',
    );
    // create a trial session
    createTrialSession({
      endDate,
      judge,
      proceedingType,
      sessionType,
      startDate,
      trialLocation,
    }).then(({ trialSessionId }) => {
      cy.wait('@getTrialSessions').then(({ response }) => {
        expect(response?.body).to.be.an('array');
        const trialSessionIds = response?.body?.map(
          (session: { trialSessionId: string }) => session.trialSessionId,
        );
        expect(trialSessionIds).to.include(trialSessionId);
      });

      // see that that trial session shows in new trial session tab
      cy.get('[data-testid="trial-session-link"]').click();
      setTrialSessionFilters({
        judge,
        proceedingType,
        sessionType,
        startDate,
        tabName: 'new',
        trialLocation,
      });

      cy.get(`[data-testid="trial-sessions-row-${trialSessionId}"]`).should(
        'exist',
      );

      createAndServePaperPetition({
        caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
        procedureType: sessionType,
        trialLocation,
      }).then(({ docketNumber }) => {
        // mark trial session cases as QC'd
        loginAsPetitionsClerk1();
        cy.get('[data-testid="trial-session-link"]').click();
        cy.visit(`/trial-session-detail/${trialSessionId}`);
        cy.get(`[data-testid="qc-complete-${docketNumber}"]:checked`).should(
          'not.exist',
        );
        cy.get(`label[for="qc-complete-${docketNumber}"]`).click();
        cy.get(`[data-testid="qc-complete-${docketNumber}"]:checked`).should(
          'exist',
        );
        // set trial session schedule
        cy.get('[data-testid="set-calendar-button"]').click();
        cy.get('#modal-button-confirm').click();
        cy.url().should('include', 'print-paper-trial-notices');
        cy.get('[data-testid="printing-complete"]').click();
        cy.url().should('include', `trial-session-detail/${trialSessionId}`);

        // View that the trial session is now in the "Calendared" tab and in OPEN status
        cy.get('[data-testid="trial-session-link"]').click();
        setTrialSessionFilters({
          judge,
          proceedingType,
          sessionStatus: SESSION_STATUS_TYPES.open,
          sessionType,
          startDate,
          tabName: 'calendared',
          trialLocation,
        });

        cy.get(`[data-testid="trial-sessions-row-${trialSessionId}"]`).should(
          'exist',
        );

        //Remove a case from the trial session
        goToCase(docketNumber);
        cy.get('[data-testid="tab-case-information"]').click();
        cy.get('#edit-case-trial-information-btn').click();
        cy.get('#remove-from-trial-session-btn').click();
        cy.get(
          '[data-testid="remove-from-trial-session-disposition-textarea"]',
        ).type(
          'We are removing the case from the trial session to close the trial session.',
        );
        cy.get('[data-testid="modal-button-confirm"]').click();

        // View trial session in "Calendared" tab and in Closed status
        cy.get('[data-testid="trial-session-link"]').click();
        setTrialSessionFilters({
          judge,
          proceedingType,
          sessionStatus: SESSION_STATUS_TYPES.closed,
          sessionType,
          startDate,
          tabName: 'calendared',
          trialLocation,
        });

        cy.get(`[data-testid="trial-sessions-row-${trialSessionId}"]`).should(
          'exist',
        );

        //View trial session in "Calendared" tab when  looking at ALL filter
        setTrialSessionFilters({
          judge,
          proceedingType,
          resetFilters: true,
          sessionStatus: 'All',
          sessionType,
          startDate,
          tabName: 'calendared',
          trialLocation,
        });

        cy.get(`[data-testid="trial-sessions-row-${trialSessionId}"]`).should(
          'exist',
        );
      });
    });
  });
});

function setTrialSessionFilters({
  judge,
  proceedingType,
  resetFilters,
  sessionStatus,
  sessionType,
  startDate,
  tabName,
  trialLocation,
}: {
  resetFilters?: boolean;
  tabName: 'calendared' | 'new';
  proceedingType: string;
  startDate: string;
  sessionType: string;
  trialLocation: string;
  judge: string;
  sessionStatus?: string;
}) {
  cy.get(`[data-testid="${tabName}-trial-sessions-tab"]`).click();
  if (resetFilters) {
    cy.get('[data-testid="trial-session-reset-filter-button"]').click();
  }
  if (sessionStatus) {
    cy.get(`[data-testid="sessionStatus-${sessionStatus}"]`).click();
  }
  cy.get(`[data-testid="proceedingType-${proceedingType}"]`).click();
  cy.get('[data-testid="trialSessionFirstStartDate-date-start-input"]')
    .eq(1)
    .type(startDate);
  cy.get('[data-testid="trialSessionLastStartDate-date-end-input"]')
    .eq(1)
    .type(startDate);
  selectTypeaheadInput('trial-session-type-filter-search', sessionType);
  selectTypeaheadInput('trial-session-location-filter-search', trialLocation);
  selectTypeaheadInput('trial-session-judge-filter-search', judge);
}
