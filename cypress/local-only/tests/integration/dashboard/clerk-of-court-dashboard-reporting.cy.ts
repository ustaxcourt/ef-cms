import {
  FORMATS,
  createDateAtStartOfWeekEST,
  createISODateString,
  formatDateString,
  prepareDateFromString,
} from '@shared/business/utilities/DateHandler';
import {
  createCalendaredReportingTrialSession,
  enableReportingCalendars,
  restoreReportingCalendars,
} from '../../../../helpers/trialSession/create-calendared-reporting-trial-session';
import {
  loginAsClerkOfCourt,
  loginAsPetitionsClerk1,
} from 'cypress/helpers/authentication/login-as-helpers';
import { logout } from '../../../../helpers/authentication/logout';

/** A due date in the current or next week, so the dashboard lists the session. */
const getDueDateInDashboardRange = (): string => {
  const today = createISODateString();
  const todayDateTime = prepareDateFromString(today);
  const currentWeekStart = prepareDateFromString(
    createDateAtStartOfWeekEST(today, FORMATS.ISO),
  );
  const daysFromWeekStart = Math.floor(
    todayDateTime.diff(currentWeekStart, 'days').days,
  );
  const dueDate =
    daysFromWeekStart < 3
      ? currentWeekStart.plus({ days: 3 })
      : todayDateTime.plus({ days: 1 });

  return formatDateString(dueDate.toISO() ?? '', FORMATS.MMDDYYYY);
};

const verifyReportingSessionFields = (trialSessionId: string): void => {
  cy.get(
    `[data-testid="current-week-session-${trialSessionId}"]:visible, [data-testid="next-week-session-${trialSessionId}"]:visible`,
  )
    .should('have.length', 1)
    .within(() => {
      cy.contains('Due Date').should('exist');
      cy.contains('Start Date').should('not.exist');
      cy.contains('Est. End Date').should('not.exist');
      cy.contains('Proc. Type').should('exist');
      cy.contains('Reporting').should('exist');
      cy.contains('Session Type').should('exist');
      cy.contains('Judge').should('exist');
    });
};

describe('Clerk of Court Dashboard - Reporting trial sessions', () => {
  let previousFlag: boolean | number | string | null;

  beforeEach(() => {
    Cypress.session.clearCurrentSessionData();
    enableReportingCalendars().then(value => {
      previousFlag = value;
    });
  });

  afterEach(() => {
    restoreReportingCalendars(previousFlag);
  });

  it('should show a Due Date and no Est. End Date for a Reporting session on desktop and mobile', () => {
    // the dashboard lists only open sessions, so the session must be calendared
    createCalendaredReportingTrialSession(loginAsPetitionsClerk1, {
      dueDate: getDueDateInDashboardRange(),
    }).then(({ trialSessionId }) => {
      logout();
      loginAsClerkOfCourt();
      verifyReportingSessionFields(trialSessionId);

      cy.viewport('iphone-xr');
      cy.reload();
      verifyReportingSessionFields(trialSessionId);
    });
  });
});
