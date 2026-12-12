import {
  calculateISODate,
  createISODateString,
  formatDateString,
  FORMATS,
} from '@shared/business/utilities/DateHandler';
import {
  loginAsCaseServicesSupervisor,
  loginAsCohen,
  loginAsCohenChambers,
  loginAsDocketClerk,
  loginAsPetitionsClerk,
  loginAsPetitionsClerk1,
} from 'cypress/helpers/authentication/login-as-helpers';
import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { createAndServePaperPetition } from 'cypress/helpers/fileAPetition/create-and-serve-paper-petition';
import { goToCase } from 'cypress/helpers/caseDetail/go-to-case';
import { createTestTrialSession as createTrialSession } from 'cypress/helpers/trialSession/create-test-trial-session';
import { calendarTrialSession } from 'cypress/helpers/trialSession/calendar-trial-session';
import { scheduleTrialSession } from 'cypress/helpers/trialSession/schedule-trial-session';
import { selectTypeaheadInput } from 'cypress/helpers/components/typeAhead/select-typeahead-input';

describe('Case Services Supervisor edits an ongoing trial session', () => {
  const trialLocation = 'Anchorage, Alaska';
  const formatSessionDate = (date: string): string =>
    formatDateString(date, FORMATS.MMDDYYYY);
  const getSessionDates = (): {
    todayISO: string;
    yesterdayISO: string;
    tomorrowISO: string;
  } => {
    const todayISO = createISODateString();
    return {
      todayISO,
      yesterdayISO: calculateISODate({
        dateString: todayISO,
        howMuch: -1,
        units: 'days',
      }),
      tomorrowISO: calculateISODate({
        dateString: todayISO,
        howMuch: 1,
        units: 'days',
      }),
    };
  };

  const createAndCalendarTrialSession = (
    startDate: string,
  ): Cypress.Chainable<string> => {
    return cy
      .task<{ trialSessionId: string }>('createTestTrialSession', {
        isCalendared: true,
        judgeEmail: 'judgecohen@example.com',
        judgeName: 'Cohen',
        startDate,
        trialLocation,
      })
      .then(({ trialSessionId }) => cy.wrap(trialSessionId));
  };

  const openTrialSessionAsCaseServicesSupervisor = (
    trialSessionId: string,
  ): void => {
    loginAsCaseServicesSupervisor();
    cy.visit(`/trial-session-detail/${trialSessionId}`);
  };

  const createCalendaredSessionWithCase = (
    yesterdayISO: string,
  ): Cypress.Chainable<{
    docketNumber: string;
    trialSessionId: string;
  }> => {
    loginAsPetitionsClerk1();
    return createTrialSession({
      judge: 'Cohen',
      trialLocation,
    }).then(({ trialSessionId }) => {
      return createAndServePaperPetition({
        caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
        includeApwDocument: false,
        trialLocation,
      }).then(({ docketNumber }) => {
        loginAsDocketClerk();
        goToCase(docketNumber);
        loginAsPetitionsClerk1();
        cy.visit(`/trial-session-detail/${trialSessionId}`);
        cy.get(`[data-testid="qc-complete-${docketNumber}"]`).click({
          force: true,
        });
        scheduleTrialSession(docketNumber, trialSessionId);
        calendarTrialSession(trialSessionId);
        cy.task('updateTestTrialSessionStartDate', {
          docketNumber,
          startDate: yesterdayISO,
          trialSessionId,
        });

        return cy.wrap({ docketNumber, trialSessionId });
      });
    });
  };

  it('should update estimated end date', () => {
    const { yesterdayISO, tomorrowISO } = getSessionDates();
    createAndCalendarTrialSession(yesterdayISO).then(trialSessionId => {
      openTrialSessionAsCaseServicesSupervisor(trialSessionId);
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="estimated-end-date-picker"]').eq(1).clear();
      cy.get('[data-testid="estimated-end-date-picker"]')
        .eq(1)
        .type(formatSessionDate(tomorrowISO));
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="trial-session-date"]').should(
        'contain',
        formatDateString(tomorrowISO, FORMATS.MMDDYY),
      );
    });
  });

  it('should not allow non case services supervisor roles to edit ongoing trial sessions', () => {
    const { yesterdayISO } = getSessionDates();
    createAndCalendarTrialSession(yesterdayISO).then(trialSessionId => {
      loginAsDocketClerk();
      cy.visit(`/trial-session-detail/${trialSessionId}`);
      cy.get('[data-testid="edit-trial-session"]').should('not.exist');
      loginAsPetitionsClerk();
      cy.visit(`/trial-session-detail/${trialSessionId}`);
      cy.get('[data-testid="edit-trial-session"]').should('not.exist');
    });
  });

  it('should not allow editing certain fields when the start date is past', () => {
    const { yesterdayISO, tomorrowISO } = getSessionDates();
    createAndCalendarTrialSession(yesterdayISO).then(trialSessionId => {
      openTrialSessionAsCaseServicesSupervisor(trialSessionId);
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="estimated-end-date-picker"]').eq(1).clear();
      cy.get('[data-testid="estimated-end-date-picker"]')
        .eq(1)
        .type(formatSessionDate(tomorrowISO));
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="trial-session-date"]').should(
        'contain',
        formatDateString(tomorrowISO, FORMATS.MMDDYY),
      );
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[name="start-date-date-picker"]').should('be.disabled');
      cy.get('[name="startTimeHours"]').should('be.disabled');
      cy.get('[name="startTimeMinutes"]').should('be.disabled');
      cy.get('[data-testid="session-type-options"]').click();
      cy.get('[data-testid="trial-session-trial-location"]').should(
        'be.disabled',
      );
      cy.get('[data-testid="trial-session-courthouse-name"]').should(
        'be.disabled',
      );
      cy.get('[data-testid="trial-session-address-1-input"]').should(
        'be.disabled',
      );
      cy.get('[name="address2"]').should('be.disabled');
      cy.get('[data-testid="trial-session-city-input"]').should('be.disabled');
      cy.get('[data-testid="trial-session-state-select"]').should(
        'be.disabled',
      );
      cy.get('[data-testid="trial-session-postal-code-input"]').should(
        'be.disabled',
      );
      cy.get('[data-testid="edit-trial-session-chambers-phone-number"]').should(
        'be.disabled',
      );
      cy.get('[data-testid="trial-session-judge"]').should('be.disabled');
      cy.get('[name="notes"]').should('be.disabled');
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
    });
  });

  it('should update trial sessions when starts today', () => {
    const { todayISO, tomorrowISO } = getSessionDates();
    createAndCalendarTrialSession(todayISO).then(trialSessionId => {
      openTrialSessionAsCaseServicesSupervisor(trialSessionId);
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="estimated-end-date-picker"]').eq(1).clear();
      cy.get('[data-testid="estimated-end-date-picker"]')
        .eq(1)
        .type(formatSessionDate(tomorrowISO));
      cy.get('[data-testid="trial-session-court-reporter"]').clear();
      cy.get('[data-testid="trial-session-court-reporter"]').type(
        'New Court Reporter',
      );
      selectTypeaheadInput(
        'irs-calendar-administrator-info-search',
        'Nero West',
      );

      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');

      cy.get('[data-testid="trial-session-date"]').should(
        'contain',
        formatDateString(tomorrowISO, FORMATS.MMDDYY),
      );
      cy.get('[data-testid="trial-session-court-reporter"]').should(
        'contain',
        'New Court Reporter',
      );
      cy.get('[data-testid="irs-calendar-admin-info-name"]').should(
        'contain',
        'Nero West',
      );
      cy.get('[data-testid="irs-calendar-admin-info-email"]').should(
        'contain',
        'irspractitioner2@example.com',
      );
      cy.get('[data-testid="irs-calendar-admin-info-phone"]').should(
        'contain',
        '+1 (555) 555-5555',
      );
    });
  });

  it('should update the court reporter', () => {
    const { yesterdayISO } = getSessionDates();
    createAndCalendarTrialSession(yesterdayISO).then(trialSessionId => {
      openTrialSessionAsCaseServicesSupervisor(trialSessionId);
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="trial-session-court-reporter"]').clear();
      cy.get('[data-testid="trial-session-court-reporter"]').type(
        'New Court Reporter',
      );
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="trial-session-court-reporter"]').should(
        'contain',
        'New Court Reporter',
      );
      loginAsCohen();
      cy.visit(`/trial-session-detail/${trialSessionId}`);
      cy.get('[data-testid="trial-session-court-reporter"]').should(
        'contain',
        'New Court Reporter',
      );
    });
  });

  it('should edit calendar administrator information', () => {
    const { yesterdayISO } = getSessionDates();
    createAndCalendarTrialSession(yesterdayISO).then(trialSessionId => {
      openTrialSessionAsCaseServicesSupervisor(trialSessionId);
      cy.get('[data-testid="edit-trial-session"]').click();
      selectTypeaheadInput(
        'irs-calendar-administrator-info-search',
        'Nero West',
      );
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="irs-calendar-admin-info-name"]').should(
        'contain',
        'Nero West',
      );
      cy.get('[data-testid="irs-calendar-admin-info-email"]').should(
        'contain',
        'irspractitioner2@example.com',
      );
      cy.get('[data-testid="irs-calendar-admin-info-phone"]').should(
        'contain',
        '+1 (555) 555-5555',
      );
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="irs-calendar-administrator-info-name"]').clear();
      cy.get('[data-testid="irs-calendar-administrator-info-email"]').clear();
      cy.get('[data-testid="irs-calendar-administrator-info-phone"]').clear();
      cy.get('[data-testid="irs-calendar-administrator-info-name"]').type(
        'New Admin',
      );
      cy.get('[data-testid="irs-calendar-administrator-info-email"]').type(
        'newadmin@example.com',
      );
      cy.get('[data-testid="irs-calendar-administrator-info-phone"]').type(
        '123-456-7890',
      );
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="irs-calendar-admin-info-name"]').should(
        'contain',
        'New Admin',
      );
      cy.get('[data-testid="irs-calendar-admin-info-email"]').should(
        'contain',
        'newadmin@example.com',
      );
      cy.get('[data-testid="irs-calendar-admin-info-phone"]').should(
        'contain',
        '123-456-7890',
      );
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="irs-calendar-administrator-info-phone"]').clear();
      cy.get('[data-testid="irs-calendar-administrator-info-phone"]').type(
        '111-111-1111',
      );
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="irs-calendar-admin-info-name"]').should(
        'contain',
        'New Admin',
      );
      cy.get('[data-testid="irs-calendar-admin-info-email"]').should(
        'contain',
        'newadmin@example.com',
      );
      cy.get('[data-testid="irs-calendar-admin-info-phone"]').should(
        'contain',
        '111-111-1111',
      );
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="irs-calendar-administrator-info-email"]').clear();
      cy.get('[data-testid="irs-calendar-administrator-info-email"]').type(
        'newnewadmin@example.com',
      );
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');

      cy.get('[data-testid="irs-calendar-admin-info-name"]').should(
        'contain',
        'New Admin',
      );
      cy.get('[data-testid="irs-calendar-admin-info-email"]').should(
        'contain',
        'newnewadmin@example.com',
      );
      cy.get('[data-testid="irs-calendar-admin-info-phone"]').should(
        'contain',
        '111-111-1111',
      );

      loginAsCohen();
      cy.visit(`/trial-session-detail/${trialSessionId}`);
      cy.get('[data-testid="irs-calendar-admin-info-name"]').should(
        'contain',
        'New Admin',
      );
      cy.get('[data-testid="irs-calendar-admin-info-email"]').should(
        'contain',
        'newnewadmin@example.com',
      );
      cy.get('[data-testid="irs-calendar-admin-info-phone"]').should(
        'contain',
        '111-111-1111',
      );
    });
  });

  it('should update trial clerk', () => {
    const { yesterdayISO } = getSessionDates();
    createAndCalendarTrialSession(yesterdayISO).then(trialSessionId => {
      openTrialSessionAsCaseServicesSupervisor(trialSessionId);
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="trial-session-trial-clerk"]').select(
        'Test trialclerk1',
      );
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="assignments-sessions-trial-clerk"]').contains(
        'Test trialclerk1',
      );
      cy.get('[data-testid="edit-trial-session"]').click();
      cy.get('[data-testid="trial-session-trial-clerk"]').select('Other');
      cy.get('[data-testid="trial-session-trial-clerk-alternate"]').type('Abu');
      cy.get('[data-testid="submit-edit-trial-session"]').click();
      cy.get('[data-testid="success-alert"]').should('be.visible');
      cy.get('[data-testid="assignments-sessions-trial-clerk"]').contains(
        'Abu',
      );
      loginAsCohen();
      cy.visit(`/trial-session-detail/${trialSessionId}`);
      cy.get('[data-testid="assignments-sessions-trial-clerk"]').contains(
        'Abu',
      );
    });
  });

  it('should not let trial session update minute sheets if minute sheets have already been opened', () => {
    const { yesterdayISO } = getSessionDates();
    createCalendaredSessionWithCase(yesterdayISO).then(
      ({ docketNumber, trialSessionId }) => {
        loginAsCohenChambers();
        cy.visit(`/trial-session-detail/${trialSessionId}`);
        cy.get(`[data-testid="minute-sheet-button-${docketNumber}"]`)
          .invoke('removeAttr', 'target')
          .click();
        cy.get(
          '[data-testid="trial-session-metadata-fieldset-trial-clerk"]',
        ).clear();
        cy.get(
          '[data-testid="trial-session-metadata-fieldset-trial-clerk"]',
        ).type('Trial Clerk James May');
        cy.get('[data-testid="courtReporter"]').clear();
        cy.get('[data-testid="courtReporter"]').type(
          'Trial Clerk Jeremy Clarkson',
        );
        cy.get('[data-testid="save-to-drafts-button-top"]').click();

        openTrialSessionAsCaseServicesSupervisor(trialSessionId);
        cy.get('[data-testid="edit-trial-session"]').click();
        cy.get('[data-testid="trial-session-trial-clerk"]').select(
          'Test trialclerk1',
        );
        cy.get('[data-testid="trial-session-court-reporter"]').clear();
        cy.get('[data-testid="trial-session-court-reporter"]').type(
          'New Court Reporter',
        );
        cy.get('[data-testid="submit-edit-trial-session"]').click();
        cy.get('[data-testid="success-alert"]').should('be.visible');
        cy.get('[data-testid="trial-session-court-reporter"]').should(
          'contain',
          'New Court Reporter',
        );
        cy.get('[data-testid="assignments-sessions-trial-clerk"]').contains(
          'Test trialclerk1',
        );
        loginAsCohenChambers();
        cy.visit(`/trial-session-detail/${trialSessionId}`);
        cy.get(`[data-testid="minute-sheet-button-${docketNumber}"]`)
          .invoke('removeAttr', 'target')
          .click();
        cy.get(
          '[data-testid="trial-session-metadata-fieldset-trial-clerk"]',
        ).should('contain.value', 'Trial Clerk James May');
        cy.get('[data-testid="courtReporter"]').should(
          'contain.value',
          'Trial Clerk Jeremy Clarkson',
        );
      },
    );
  });

  it('should auto populate minute sheets if not already been opened', () => {
    const { yesterdayISO } = getSessionDates();
    createCalendaredSessionWithCase(yesterdayISO).then(
      ({ docketNumber, trialSessionId }) => {
        openTrialSessionAsCaseServicesSupervisor(trialSessionId);
        cy.get('[data-testid="edit-trial-session"]').click();
        cy.get('[data-testid="trial-session-trial-clerk"]').select(
          'Test trialclerk1',
        );
        cy.get('[data-testid="trial-session-court-reporter"]').clear();
        cy.get('[data-testid="trial-session-court-reporter"]').type(
          'New Court Reporter',
        );
        cy.get('[data-testid="submit-edit-trial-session"]').click();
        cy.get('[data-testid="success-alert"]').should('be.visible');
        cy.get('[data-testid="trial-session-court-reporter"]').should(
          'contain',
          'New Court Reporter',
        );
        cy.get('[data-testid="assignments-sessions-trial-clerk"]').contains(
          'Test trialclerk1',
        );
        loginAsCohenChambers();
        cy.visit(`/trial-session-detail/${trialSessionId}`);
        cy.get(`[data-testid="minute-sheet-button-${docketNumber}"]`)
          .invoke('removeAttr', 'target')
          .click();
        cy.get(
          '[data-testid="trial-session-metadata-fieldset-trial-clerk"]',
        ).should('contain.value', 'Test trialclerk1');
        cy.get('[data-testid="courtReporter"]').should(
          'contain.value',
          'New Court Reporter',
        );
      },
    );
  });
});
