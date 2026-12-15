import {
  CLERK_OF_COURT_DASHBOARD_LABELS,
  DAYS_IN_WEEK,
  DAYS_TO_WEEK_END,
  SESSION_STATUS_TYPES,
  SESSION_TYPES,
  TRIAL_SESSION_PROCEEDING_TYPES,
  TrialSessionProceedingType,
} from '@shared/business/entities/EntityConstants';
import { TrialSessionInfoDTO } from '@shared/business/dto/trialSessions/TrialSessionInfoDTO';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { formattedClerkOfCourtDashboardTrialSessions as formattedClerkOfCourtDashboardTrialSessionsComputed } from './formattedClerkOfCourtDashboardTrialSessions';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../../withAppContext';
import {
  calculateISODate,
  createDateAtStartOfWeekEST,
  createEndOfDayISO,
  createISODateString,
  deconstructDate,
  FORMATS,
} from '@shared/business/utilities/DateHandler';
import * as DateHandler from '@shared/business/utilities/DateHandler';

const formattedClerkOfCourtDashboardTrialSessions = withAppContextDecorator(
  formattedClerkOfCourtDashboardTrialSessionsComputed,
  applicationContext,
);

describe('formattedClerkOfCourtDashboardTrialSessions', () => {
  let mockToday = DateHandler.createISODateAtStartOfDayEST();

  beforeEach(() => {
    jest
      .spyOn(DateHandler, 'createISODateAtStartOfDayEST')
      .mockImplementation(() => mockToday);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    mockToday = DateHandler.createISODateString();
  });

  const getCurrentWeekStart = () => {
    const today = DateHandler.createISODateAtStartOfDayEST();
    const weekStart = DateHandler.createDateAtStartOfWeekEST(
      today,
      FORMATS.ISO,
    );
    return DateHandler.createISODateString(weekStart, FORMATS.ISO);
  };

  const getCurrentWeekEnd = () => {
    const weekStart = getCurrentWeekStart();
    const currentWeekEndDay = calculateISODate({
      dateString: weekStart,
      howMuch: DAYS_TO_WEEK_END,
      units: 'days',
    });
    return createEndOfDayISO(deconstructDate(currentWeekEndDay));
  };

  const getNextWeekStart = () => {
    const today = DateHandler.createISODateAtStartOfDayEST();
    const nextWeekAnyDayDateTimeISO = calculateISODate({
      dateString: today,
      howMuch: DAYS_IN_WEEK,
      units: 'days',
    });
    const nextWeekStart = createDateAtStartOfWeekEST(
      nextWeekAnyDayDateTimeISO,
      FORMATS.ISO,
    );
    return createISODateString(nextWeekStart, FORMATS.ISO);
  };

  const getNextWeekEnd = () => {
    const nextWeekStart = getNextWeekStart();
    const nextWeekEndDay = calculateISODate({
      dateString: nextWeekStart,
      howMuch: DAYS_TO_WEEK_END,
      units: 'days',
    });
    return createEndOfDayISO(deconstructDate(nextWeekEndDay));
  };

  const getWeeks = () => ({
    currentWeekEnd: getCurrentWeekEnd(),
    currentWeekStart: getCurrentWeekStart(),
    nextWeekEnd: getNextWeekEnd(),
    nextWeekStart: getNextWeekStart(),
  });

  const createTrialSession = (
    overrides: Partial<TrialSessionInfoDTO> = {},
  ): TrialSessionInfoDTO => ({
    isCalendared: true,
    judge: { name: 'Test Judge', userId: 'test-judge-id' },
    proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
    sessionScope: 'Location-based',
    sessionStatus: SESSION_STATUS_TYPES.open,
    sessionType: SESSION_TYPES.regular,
    startDate: getCurrentWeekStart(),
    term: 'Fall',
    termYear: '2024',
    trialLocation: 'Hartford, Connecticut',
    trialSessionId: 'test-session-id',
    ...overrides,
  });

  describe('week filtering', () => {
    it('filters trial sessions by current week and next week', () => {
      const currentWeekStart = getCurrentWeekStart();
      const nextWeekStart = getNextWeekStart();

      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '1',
          startDate: currentWeekStart,
          trialLocation: 'Hartford, Connecticut',
          judge: { name: 'Judge 1', userId: '1' },
          trialClerk: { name: 'Clerk 1', userId: 'clerk-1' },
        }),
        createTrialSession({
          trialSessionId: '2',
          startDate: nextWeekStart,
          trialLocation: 'Knoxville, TN',
          sessionType: SESSION_TYPES.small,
          judge: { name: 'Judge 2', userId: '2' },
          trialClerk: { name: 'Clerk 2', userId: 'clerk-2' },
        }),
        createTrialSession({
          trialSessionId: '3',
          startDate: DateHandler.createISODateAtStartOfDayEST(),
          trialLocation: 'Jacksonville, FL',
          judge: { name: 'Judge 3', userId: '3' },
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      expect(result.formattedCurrentWeekSessions.length).toBe(2);
      expect(result.formattedNextWeekSessions.length).toBe(1);
      expect(
        result.formattedCurrentWeekSessions.some(s => s.trialSessionId === '1'),
      ).toBe(true);
      expect(
        result.formattedCurrentWeekSessions.some(s => s.trialSessionId === '3'),
      ).toBe(true);
      expect(
        result.formattedNextWeekSessions.some(s => s.trialSessionId === '2'),
      ).toBe(true);
    });

    it('includes sessions at week boundaries', () => {
      const currentWeekStart = getCurrentWeekStart();
      const currentWeekEnd = getCurrentWeekEnd();
      const nextWeekStart = getNextWeekStart();
      const nextWeekEnd = getNextWeekEnd();

      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: 'start-boundary',
          startDate: currentWeekStart,
        }),
        createTrialSession({
          trialSessionId: 'end-boundary',
          startDate: currentWeekEnd,
        }),
        createTrialSession({
          trialSessionId: 'next-start-boundary',
          startDate: nextWeekStart,
        }),
        createTrialSession({
          trialSessionId: 'next-end-boundary',
          startDate: nextWeekEnd,
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      expect(result.formattedCurrentWeekSessions.length).toBe(2);
      expect(result.formattedNextWeekSessions.length).toBe(2);
      expect(
        result.formattedCurrentWeekSessions.some(
          s => s.trialSessionId === 'start-boundary',
        ),
      ).toBe(true);
      expect(
        result.formattedCurrentWeekSessions.some(
          s => s.trialSessionId === 'end-boundary',
        ),
      ).toBe(true);
      expect(
        result.formattedNextWeekSessions.some(
          s => s.trialSessionId === 'next-start-boundary',
        ),
      ).toBe(true);
      expect(
        result.formattedNextWeekSessions.some(
          s => s.trialSessionId === 'next-end-boundary',
        ),
      ).toBe(true);
    });

    it('excludes sessions outside current and next week', () => {
      const currentWeekStart = getCurrentWeekStart();
      const pastDate = DateHandler.prepareDateFromString(currentWeekStart)
        .minus({ days: 7 })
        .toISO()!;
      const futureDate = DateHandler.prepareDateFromString(getNextWeekEnd())
        .plus({ days: 1 })
        .toISO()!;

      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: 'past',
          startDate: pastDate,
        }),
        createTrialSession({
          trialSessionId: 'future',
          startDate: futureDate,
        }),
        createTrialSession({
          trialSessionId: 'current',
          startDate: currentWeekStart,
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      expect(result.formattedCurrentWeekSessions.length).toBe(1);
      expect(result.formattedNextWeekSessions.length).toBe(0);
      expect(
        result.formattedCurrentWeekSessions.some(
          s => s.trialSessionId === 'current',
        ),
      ).toBe(true);
    });
  });

  describe('session status filtering', () => {
    it('returns only open trial sessions', () => {
      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '1',
          trialLocation: 'Hartford, Connecticut',
          judge: { name: 'Judge 1', userId: '1' },
        }),
        createTrialSession({
          trialSessionId: '2',
          sessionStatus: SESSION_STATUS_TYPES.closed,
          trialLocation: 'Knoxville, TN',
          judge: { name: 'Judge 2', userId: '2' },
        }),
        createTrialSession({
          trialSessionId: '3',
          sessionStatus: SESSION_STATUS_TYPES.new,
          trialLocation: 'Jacksonville, FL',
          judge: { name: 'Judge 3', userId: '3' },
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      const allSessions = [
        ...result.formattedCurrentWeekSessions,
        ...result.formattedNextWeekSessions,
      ];
      expect(allSessions.length).toBe(1);
      expect(allSessions[0].trialSessionId).toBe('1');
    });
  });

  describe('field formatting', () => {
    it('formats all required fields correctly', () => {
      const currentWeekStart = getCurrentWeekStart();
      const estimatedEndDate = DateHandler.prepareDateFromString(
        currentWeekStart,
      )
        .plus({ days: 3 })
        .toISO()!;

      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '1',
          startDate: currentWeekStart,
          estimatedEndDate,
          trialLocation: 'Hartford, Connecticut',
          judge: { name: 'Judge 1', userId: '1' },
          trialClerk: { name: 'Clerk 1', userId: 'clerk-1' },
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      const session =
        result.formattedCurrentWeekSessions[0] ||
        result.formattedNextWeekSessions[0];

      expect(session).toMatchObject({
        trialSessionId: '1',
        formattedStartDate: expect.any(String),
        formattedEstimatedEndDate: expect.any(String),
        trialLocation: 'Hartford, Connecticut',
        proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
        sessionType: SESSION_TYPES.regular,
        judge: { name: 'Judge 1', userId: '1' },
        trialClerk: { name: 'Clerk 1', userId: 'clerk-1' },
      });
      expect(session.formattedStartDate).toMatch(/^\d{2}\/\d{2}\/\d{2}$/);
      expect(session.formattedEstimatedEndDate).toMatch(
        /^\d{2}\/\d{2}\/\d{2}$/,
      );
    });

    it('sets isReportingSession and the Due Date label only for Reporting sessions', () => {
      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: {
              trialSessions: [
                createTrialSession({
                  proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
                  trialSessionId: 'reporting',
                }),
                createTrialSession({
                  proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
                  trialSessionId: 'in-person',
                }),
              ],
              weeks: getWeeks(),
            },
            status: 'loaded',
          },
        },
      });

      const sessions = [
        ...result.formattedCurrentWeekSessions,
        ...result.formattedNextWeekSessions,
      ];
      expect(
        sessions.find(s => s.trialSessionId === 'reporting'),
      ).toMatchObject({
        isReportingSession: true,
        startDateLabel: CLERK_OF_COURT_DASHBOARD_LABELS.FIELD_DUE_DATE,
      });
      expect(
        sessions.find(s => s.trialSessionId === 'in-person'),
      ).toMatchObject({
        isReportingSession: false,
        startDateLabel: CLERK_OF_COURT_DASHBOARD_LABELS.FIELD_START_DATE,
      });
    });

    it('handles sessions without trialClerk', () => {
      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '1',
          trialLocation: 'Hartford, Connecticut',
          judge: { name: 'Judge 1', userId: '1' },
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      const session =
        result.formattedCurrentWeekSessions[0] ||
        result.formattedNextWeekSessions[0];

      expect(session.trialClerk).toBeUndefined();
      expect(session.judge).toEqual({ name: 'Judge 1', userId: '1' });
    });

    it('handles sessions without estimatedEndDate', () => {
      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '1',
          trialLocation: 'Hartford, Connecticut',
          judge: { name: 'Judge 1', userId: '1' },
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      const session =
        result.formattedCurrentWeekSessions[0] ||
        result.formattedNextWeekSessions[0];

      expect(session.formattedEstimatedEndDate).toBe('');
    });

    it('handles sessions with missing optional fields', () => {
      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '1',
          judge: undefined,
          trialLocation: undefined,
          proceedingType: '' as TrialSessionProceedingType,
          sessionType: '',
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      const session =
        result.formattedCurrentWeekSessions[0] ||
        result.formattedNextWeekSessions[0];

      expect(session.judge).toEqual({ name: 'Unassigned', userId: '' });
      expect(session.trialLocation).toBe('');
      expect(session.proceedingType).toBe('');
      expect(session.sessionType).toBe('');
    });
  });

  describe('sorting', () => {
    it('sorts sessions by start date', () => {
      const currentWeekStart = getCurrentWeekStart();
      const currentWeekStartDateTime =
        DateHandler.prepareDateFromString(currentWeekStart);

      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '3',
          startDate: currentWeekStartDateTime.plus({ days: 2 }).toISO()!,
          trialLocation: 'Hartford, Connecticut',
          judge: { name: 'Judge 3', userId: '3' },
        }),
        createTrialSession({
          trialSessionId: '1',
          startDate: currentWeekStart,
          trialLocation: 'Knoxville, TN',
          judge: { name: 'Judge 1', userId: '1' },
        }),
        createTrialSession({
          trialSessionId: '2',
          startDate: currentWeekStartDateTime.plus({ days: 1 }).toISO()!,
          trialLocation: 'Jacksonville, FL',
          judge: { name: 'Judge 2', userId: '2' },
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      const sessions = result.formattedCurrentWeekSessions;
      expect(sessions.length).toBeGreaterThanOrEqual(3);
      expect(sessions[0].trialSessionId).toBe('1');
      expect(sessions[1].trialSessionId).toBe('2');
      expect(sessions[2].trialSessionId).toBe('3');
    });
  });

  describe('edge cases', () => {
    it('returns empty arrays when no sessions match', () => {
      const pastDate = DateHandler.prepareDateFromString(getCurrentWeekStart())
        .minus({ days: 14 })
        .toISO()!;

      const TRIAL_SESSIONS = [
        createTrialSession({
          trialSessionId: '1',
          startDate: pastDate,
          trialLocation: 'Hartford, Connecticut',
          judge: { name: 'Judge 1', userId: '1' },
        }),
      ];

      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: TRIAL_SESSIONS, weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      expect(result.formattedCurrentWeekSessions).toEqual([]);
      expect(result.formattedNextWeekSessions).toEqual([]);
    });

    it('handles empty trial sessions array', () => {
      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: [], weeks: getWeeks() },
            status: 'loaded',
          },
        },
      });

      expect(result.formattedCurrentWeekSessions).toEqual([]);
      expect(result.formattedNextWeekSessions).toEqual([]);
    });

    it('groups the sessions by the weeks from the response, not by the client clock', () => {
      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: {
              trialSessions: [
                createTrialSession({
                  startDate: '2020-03-02T05:00:00.000Z',
                  trialSessionId: 'current-week',
                }),
                createTrialSession({
                  startDate: '2020-03-09T04:00:00.000Z',
                  trialSessionId: 'next-week',
                }),
              ],
              weeks: {
                currentWeekEnd: '2020-03-09T03:59:59.999Z',
                currentWeekStart: '2020-03-02T05:00:00.000Z',
                nextWeekEnd: '2020-03-16T03:59:59.999Z',
                nextWeekStart: '2020-03-09T04:00:00.000Z',
              },
            },
            status: 'loaded',
          },
        },
      });

      expect(
        result.formattedCurrentWeekSessions.map(s => s.trialSessionId),
      ).toEqual(['current-week']);
      expect(
        result.formattedNextWeekSessions.map(s => s.trialSessionId),
      ).toEqual(['next-week']);
    });

    it('returns empty arrays when the response has no weeks', () => {
      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: { trialSessions: [createTrialSession()] },
            status: 'loaded',
          },
        },
      });

      expect(result.formattedCurrentWeekSessions).toEqual([]);
      expect(result.formattedNextWeekSessions).toEqual([]);
    });

    it('handles undefined trial sessions', () => {
      const result = runCompute(formattedClerkOfCourtDashboardTrialSessions, {
        state: {
          clerkOfCourtDashboardTrialSessions: {
            data: undefined,
            status: 'loaded',
          },
        },
      });

      expect(result.formattedCurrentWeekSessions).toEqual([]);
      expect(result.formattedNextWeekSessions).toEqual([]);
    });
  });
});
