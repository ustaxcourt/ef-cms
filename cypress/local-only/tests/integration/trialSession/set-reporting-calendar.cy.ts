import { ALLOWLIST_FEATURE_FLAGS } from '@shared/business/entities/EntityConstants';
import {
  CalendaredReportingTrialSession,
  REPORTING_DUE_DATE,
  REPORTING_DUE_DATE_SHORT,
  REPORTING_JUDGE,
  createCalendaredReportingTrialSession,
  createReportingTrialSession,
  createReportingTrialSessionWithQcCompleteCase,
  enableReportingCalendars,
  markCaseQcCompleteForTrial,
  restoreReportingCalendars,
  setCalendarAndWaitForNotices,
} from '../../../../helpers/trialSession/create-calendared-reporting-trial-session';
import {
  FORMATS,
  calculateISODate,
  formatDateString,
} from '@shared/business/utilities/DateHandler';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { scheduleTrialSession } from '../../../../helpers/trialSession/schedule-trial-session';
import {
  loginAsCaseServicesSupervisor,
  loginAsClerkOfCourt,
  loginAsDocketClerk,
  loginAsPetitioner,
  loginAsPetitionsClerk,
  loginAsTrialClerk,
} from '../../../../helpers/authentication/login-as-helpers';

/**
 * Checks the date and description of each deadline on the Tracked Items tab of the
 * displayed case, in any order.
 */
function assertCaseDeadlines(expected: [string, string][]): void {
  cy.get('.case-deadline-row').should($rows => {
    const actual = [...$rows]
      .map(row => [
        row
          .querySelector('[data-testid="case-deadline-date"]')
          ?.textContent?.trim(),
        row
          .querySelector('[data-testid="case-deadline-description"]')
          ?.textContent?.trim(),
      ])
      .sort();
    expect(actual).to.deep.equal([...expected].sort());
  });
}

describe('Set Reporting Calendar', { scrollBehavior: 'center' }, () => {
  let previousFlag: boolean | number | string | null;

  beforeEach(() => {
    enableReportingCalendars().then(value => {
      previousFlag = value;
    });
  });

  afterEach(() => {
    restoreReportingCalendars(previousFlag);
  });

  const calendarSetters = [
    { login: loginAsPetitionsClerk, role: 'petitions clerk' },
    { login: loginAsCaseServicesSupervisor, role: 'case services supervisor' },
    { login: loginAsClerkOfCourt, role: 'clerk of the court' },
  ];

  calendarSetters.forEach(({ login, role }) => {
    it(`should let a ${role} set a Reporting calendar, calendaring the QC complete case with a NAJ, an SSO, and a "PTMs Due" deadline`, () => {
      createCalendaredReportingTrialSession(login).then(
        ({ docketNumber, trialSessionId }: CalendaredReportingTrialSession) => {
          // The calendared session keeps its Reporting layout and lists the case
          cy.location('pathname').should(
            'eq',
            `/trial-session-detail/${trialSessionId}`,
          );
          cy.contains('p.label', 'Due date').should('be.visible');
          cy.contains('h3', /^Reporting$/).should('be.visible');
          cy.contains('button', 'Print Session Information').should(
            'be.visible',
          );
          cy.get('[data-testid="set-calendar-button"]').should('not.exist');
          cy.contains('a', docketNumber).should('be.visible');

          // The session displays on the Calendared view
          cy.get('[data-testid="trial-session-link"]').click();
          cy.get('[data-testid="calendared-trial-sessions-tab"]').click();
          cy.get('[data-testid="proceedingType-Reporting"]').click();
          cy.get(`[data-testid="trial-sessions-row-${trialSessionId}"]`)
            .should('contain.text', 'Reporting')
            .and('contain.text', REPORTING_DUE_DATE_SHORT);

          // The case is calendared and assigned to the session judge
          goToCase(docketNumber);
          cy.get('[data-testid="case-status"]').should(
            'contain.text',
            'Calendared',
          );
          cy.get('.big-blue-header [data-icon="gavel"]')
            .parent()
            .should('contain.text', REPORTING_JUDGE);

          // A Notice of Assignment of Judge and a Standing Scheduling Order are docketed and served
          cy.contains('[data-testid^="docket-entry-eventCode-"]', /^\s*NAJ\s*$/)
            .closest('tr')
            .as('NAJ_ROW');
          cy.get('@NAJ_ROW').should(
            'contain.text',
            `Notice of Assignment of Judge to Judge ${REPORTING_JUDGE}`,
          );
          cy.get('@NAJ_ROW')
            .find('[data-testid^="docket-entry-servedPartiesCode-"]')
            .should('contain.text', 'B');
          cy.get('@NAJ_ROW')
            .find('[data-testid="docket-record-cell-not-served"]')
            .should('not.contain.text', 'Not served');

          cy.contains('[data-testid^="docket-entry-eventCode-"]', /^\s*SSO\s*$/)
            .closest('tr')
            .as('SSO_ROW');
          cy.get('@SSO_ROW').should(
            'contain.text',
            'Standing Scheduling Order',
          );
          cy.get('@SSO_ROW')
            .find('[data-testid^="docket-entry-servedPartiesCode-"]')
            .should('contain.text', 'B');
          cy.get('@SSO_ROW')
            .find('[data-testid="docket-record-cell-not-served"]')
            .should('not.contain.text', 'Not served');

          // No Notice of Trial or Standing Pretrial Order is docketed
          cy.contains(
            '[data-testid^="docket-entry-eventCode-"]',
            /^\s*(NTD|SPTO|SPOS)\s*$/,
          ).should('not.exist');

          // A deadline for the Pretrial Memorandum is created on the due date
          cy.get('[data-testid="tab-tracked-items"]').click();
          cy.get('[data-testid="case-deadline-description"]')
            .should('have.length', 1)
            .and('contain.text', 'PTMs Due');
          cy.get('[data-testid="case-deadline-date"]').should(
            'contain.text',
            REPORTING_DUE_DATE_SHORT,
          );
        },
      );
    });
  });

  it('should prompt for the paper service documents when the calendar is set with a case that has a paper service party', () => {
    createAndServePaperPetition().then(({ docketNumber }) => {
      createReportingTrialSessionWithQcCompleteCase(loginAsPetitionsClerk, {
        docketNumber,
      }).then(trialSessionId => {
        cy.get('[data-testid="set-calendar-button"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        // The notices for the paper service parties must be printed
        cy.location('pathname', { timeout: 120000 }).should(
          'include',
          'print-paper-trial-notices',
        );
        cy.get('[data-testid="printing-complete"]').click();
        cy.location('pathname').should(
          'eq',
          `/trial-session-detail/${trialSessionId}`,
        );

        // The documents can be printed again from the session
        cy.get('[data-testid="trial-session-open-paper-service-pdfs"]').click();
        cy.get('[data-testid="trial-session-paper-pdf-options"]').should(
          'contain.text',
          'Initial Calendaring',
        );
      });
    });
  });

  it('should not remind the user to serve 30 day notices for a Reporting session that is due in 30 days', () => {
    const dueDateIso = calculateISODate({ howMuch: 30, units: 'days' });

    createCalendaredReportingTrialSession(loginAsPetitionsClerk, {
      dueDate: formatDateString(dueDateIso, FORMATS.MMDDYYYY),
    }).then(({ trialSessionId }: CalendaredReportingTrialSession) => {
      cy.contains('p.label', 'Due date').should('be.visible');
      cy.contains('30-day trial notices are due by').should('not.exist');

      cy.get('[data-testid="trial-session-link"]').click();
      cy.get('[data-testid="calendared-trial-sessions-tab"]').click();
      cy.get('[data-testid="proceedingType-Reporting"]').click();
      cy.get(`[data-testid="trial-sessions-row-${trialSessionId}"]`)
        .should('contain.text', formatDateString(dueDateIso, FORMATS.MMDDYY))
        .find('[data-icon="clock"]')
        .should('not.exist');
    });
  });

  it('should not offer minute sheets to a trial clerk for a calendared Reporting session', () => {
    createCalendaredReportingTrialSession(loginAsPetitionsClerk).then(
      ({ docketNumber, trialSessionId }: CalendaredReportingTrialSession) => {
        loginAsTrialClerk();
        cy.visit(`/trial-session-detail/${trialSessionId}`);
        cy.contains('a', docketNumber).should('be.visible');

        cy.get('[data-testid="new-minute-sheet-button"]').should('not.exist');
        cy.get(`[data-testid="minute-sheet-button-${docketNumber}"]`).should(
          'not.exist',
        );

        // Navigating directly to the minute sheet sends the user back to the trial sessions list
        cy.visit(
          `/trial-session-detail/${trialSessionId}/case/${docketNumber}/minutes`,
        );
        cy.location('pathname').should('eq', '/trial-sessions');
        cy.get('[data-testid="trial-session-minutes-page"]').should(
          'not.exist',
        );
      },
    );
  });

  it('should not ask to generate, or docket, a notice when a case services supervisor edits the due date and judge of a calendared Reporting session', () => {
    createCalendaredReportingTrialSession(loginAsCaseServicesSupervisor).then(
      ({ docketNumber, trialSessionId }: CalendaredReportingTrialSession) => {
        cy.visit(`/trial-session-detail/${trialSessionId}`);
        cy.get('[data-testid="edit-trial-session"]').click();
        cy.get('#due-date-picker').clear();
        cy.get('#due-date-picker').type('03/15/2099');
        cy.get('[data-testid="trial-session-judge"]').select('Colvin');
        cy.intercept('PUT', '**/async/trial-sessions').as('editReporting');
        cy.get('[data-testid="submit-edit-trial-session"]').click();

        // The session is saved straight away, with no notice confirmation modal
        cy.wait('@editReporting');
        cy.get('[data-testid="modal-button-confirm"]').should('not.exist');
        cy.get('[data-testid="success-alert"]', { timeout: 60000 }).should(
          'contain.text',
          'Trial session updated',
        );
        cy.get('[data-testid="trial-session-date"]')
          .invoke('text')
          .should('contain', '03/15/99');

        // Only the two documents from setting the calendar are on the docket record
        goToCase(docketNumber);
        cy.contains(
          '[data-testid^="docket-entry-eventCode-"]',
          /^\s*NAJ\s*$/,
        ).should('exist');
        cy.contains(
          '[data-testid^="docket-entry-eventCode-"]',
          /^\s*SSO\s*$/,
        ).should('exist');
        cy.contains(
          '[data-testid^="docket-entry-eventCode-"]',
          /^\s*(NOT|NOTT|NTD)\s*$/,
        ).should('not.exist');
      },
    );
  });

  it('should move only the "PTMs Due" deadlines that the calendar created, for cases still on the calendar, when the due date changes', () => {
    loginAsPetitioner();
    externalUserCreatesElectronicCase().then(removedDocketNumber => {
      loginAsPetitioner();
      externalUserCreatesElectronicCase().then(docketNumber => {
        createReportingTrialSessionWithQcCompleteCase(loginAsPetitionsClerk, {
          docketNumber,
        }).then(trialSessionId => {
          scheduleTrialSession(removedDocketNumber, trialSessionId);
          cy.get('[data-testid="success-alert"]').should('be.visible');
          loginAsPetitionsClerk();
          cy.visit(`/trial-session-detail/${trialSessionId}`);
          markCaseQcCompleteForTrial(removedDocketNumber);
          setCalendarAndWaitForNotices();

          // A docket clerk edits the deadline that the calendar created, and adds their own
          loginAsDocketClerk();
          goToCase(docketNumber);
          cy.get('[data-testid="tab-tracked-items"]').click();
          cy.get('.case-deadline-row').should('have.length', 1);
          cy.get('[data-testid="case-deadline-edit-button"]').click();
          cy.get('#deadline-date-picker').clear();
          cy.get('#deadline-date-picker').type('02/20/2099');
          cy.get('[data-testid="case-deadline-description-input"]').clear();
          cy.get('[data-testid="case-deadline-description-input"]').type(
            'PTMs Due - edited',
          );
          cy.get('[data-testid="modal-button-confirm"]').click();
          assertCaseDeadlines([['02/20/99', 'PTMs Due - edited']]);
          cy.get('[data-testid="case-detail-menu-button"]').click();
          cy.get('[data-testid="menu-button-create-deadline"]').click();
          cy.get('#deadline-date-picker').type(REPORTING_DUE_DATE);
          cy.get('[data-testid="case-deadline-description-input"]').type(
            'PTMs Due',
          );
          cy.get('[data-testid="modal-button-confirm"]').click();
          cy.get('[data-testid="success-alert"]').should(
            'contain.text',
            'Deadline saved.',
          );

          // A petitions clerk removes the other case, then changes the due date
          loginAsPetitionsClerk();
          goToCase(removedDocketNumber);
          cy.get('[data-testid="tab-case-information"]').click();
          cy.get('#edit-case-trial-information-btn').click();
          cy.get('#remove-from-trial-session-btn').click();
          cy.get(
            '[data-testid="remove-from-trial-session-disposition-textarea"]',
          ).type('Removed to test the Reporting deadline');
          cy.get('[data-testid="modal-button-confirm"]').click();
          cy.get('[data-testid="success-alert"]').should('be.visible');

          cy.visit(`/trial-session-detail/${trialSessionId}`);
          cy.get('[data-testid="edit-trial-session"]').click();
          cy.get('#due-date-picker').clear();
          cy.get('#due-date-picker').type('03/15/2099');
          cy.get('[data-testid="submit-edit-trial-session"]').click();
          cy.get('[data-testid="success-alert"]', { timeout: 60000 }).should(
            'contain.text',
            'Trial session updated',
          );

          // The created deadline moves and loses the user's edits. The user's own deadline stays.
          goToCase(docketNumber);
          cy.get('[data-testid="tab-tracked-items"]').click();
          assertCaseDeadlines([
            [REPORTING_DUE_DATE_SHORT, 'PTMs Due'],
            ['03/15/99', 'PTMs Due'],
          ]);

          // The deadline of the removed case stays on the old due date
          goToCase(removedDocketNumber);
          cy.get('[data-testid="tab-tracked-items"]').click();
          assertCaseDeadlines([[REPORTING_DUE_DATE_SHORT, 'PTMs Due']]);
        });
      });
    });
  });

  it('should let a docket clerk manually add a case to a calendared Reporting session, which is marked "(RP)" in the trial session list', () => {
    createCalendaredReportingTrialSession(loginAsPetitionsClerk).then(
      ({ trialSessionId }: CalendaredReportingTrialSession) => {
        loginAsPetitioner();
        externalUserCreatesElectronicCase().then(manuallyAddedDocketNumber => {
          loginAsDocketClerk();
          goToCase(manuallyAddedDocketNumber);
          cy.get('[data-testid="tab-case-information"]').click();
          cy.get('[data-testid="add-to-trial-session-btn"]').click();
          cy.get('[data-testid="all-locations-option"]').click();
          cy.get(
            `[data-testid="trial-session-select"] option[value="${trialSessionId}"]`,
          ).should('contain.text', '(RP)');
          cy.get('[data-testid="trial-session-select"]').select(trialSessionId);
          cy.get('[data-testid="modal-button-confirm"]').click();

          cy.get('[data-testid="success-alert"]').should(
            'contain.text',
            'Case set for trial.',
          );
          cy.get('[data-testid="case-status"]').should(
            'contain.text',
            'Calendared',
          );

          cy.get('[data-testid="trial-session-location-link"]').click();
          cy.location('pathname').should(
            'eq',
            `/trial-session-detail/${trialSessionId}`,
          );
          cy.contains('a', manuallyAddedDocketNumber).should('be.visible');
        });
      },
    );
  });

  it('should tell the user that setting a Reporting calendar is not enabled when the feature flag is turned off after the session was created', () => {
    loginAsPetitionsClerk();
    createReportingTrialSession().then(trialSessionId => {
      cy.task('toggleFeatureFlag', {
        flag: ALLOWLIST_FEATURE_FLAGS.REPORTING_CALENDARS.key,
        flagValue: false,
      });
      cy.intercept('GET', '**/system/feature-flag/', {
        [ALLOWLIST_FEATURE_FLAGS.REPORTING_CALENDARS.key]: false,
      });
      loginAsPetitionsClerk();
      cy.visit(`/trial-session-detail/${trialSessionId}`);

      cy.get('[data-testid="set-calendar-button"]').click();

      cy.contains('Setting a Reporting calendar is not enabled.').should(
        'be.visible',
      );
      cy.get('[data-testid="modal-button-confirm"]').should('not.exist');
      cy.get('[data-testid="set-calendar-button"]').should('be.visible');
    });
  });

  it('should ask for a judge when setting the calendar of a Reporting session that does not have one', () => {
    loginAsPetitionsClerk();
    cy.get('[data-testid="trial-session-link"]').click();
    cy.get('[data-testid="add-trial-session-button"]').click();
    cy.get('[data-testid="Reporting-proceeding-label"]').click();
    cy.get('#due-date-picker').type('02/10/2099');
    cy.get('[data-testid="session-type-Regular"]').click();
    cy.get('[data-testid="trial-session-number-of-cases-allowed"]').type('10');
    cy.get('[data-testid="trial-session-trial-location"]').select(
      'Mobile, Alabama',
    );
    cy.intercept('POST', '**/trial-sessions').as('createReporting');
    cy.get('[data-testid="submit-trial-session"]').click();
    cy.wait('@createReporting').then(({ response }) => {
      cy.visit(`/trial-session-detail/${response?.body.trialSessionId}`);
    });

    cy.get('[data-testid="set-calendar-button"]').click();

    cy.contains('Provide a judge to set this trial session.').should(
      'be.visible',
    );
    cy.get('[data-testid="modal-button-confirm"]').should('not.exist');
  });
});
