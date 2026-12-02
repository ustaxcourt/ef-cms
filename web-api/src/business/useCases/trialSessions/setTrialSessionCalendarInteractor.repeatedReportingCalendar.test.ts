import '@web-api/persistence/postgres/caseDeadlines/mocks.jest';
import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/messages/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import '@web-api/persistence/postgres/trialSessions/mocks.jest';
jest.mock(
  '@web-api/persistence/postgres/caseDeadlines/trialSessionCalendarInteractorUtils.ts',
);
jest.mock('@web-api/persistence/postgres/featureFlag/getFeatureFlagValue');
import { MOCK_CASE } from '@shared/test/mockCase';
import {
  SESSION_TYPES,
  TRIAL_SESSION_PROCEEDING_TYPES,
} from '@shared/business/entities/EntityConstants';
import { NotificationMessage } from '@web-api/notifications/sendNotificationToUserTypes';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { mockPetitionsClerkUser } from '@shared/test/mockAuthUsers';
import { setTrialSessionCalendarInteractor } from './setTrialSessionCalendarInteractor';
import { getEligibleCasesForTrialSession as getEligibleCasesForTrialSessionMock } from '@web-api/persistence/postgres/cases/getEligibleCasesForTrialSession';
import { upsertCases as upsertCasesMock } from '@web-api/persistence/postgres/cases/upsertCases';
import { tryGetLocks as tryGetLocksMock } from '@web-api/persistence/postgres/utils/operation/tryGetLocks';
import {
  getCalendaredCasesForTrialSession as getCalendaredCasesForTrialSessionMock,
  RawCaseAndCaseOrder,
} from '@web-api/persistence/postgres/trialSessions/getCalendaredCasesForTrialSession';
import { getTrialSessionById as getTrialSessionByIdMock } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';
import { updateTrialSession as updateTrialSessionMock } from '@web-api/persistence/postgres/trialSessions/updateTrialSession';
import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { getFeatureFlagValue as getFeatureFlagValueMock } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValue';
import { upsertCaseDeadlines as upsertCaseDeadlinesMock } from '@web-api/persistence/postgres/caseDeadlines/upsertCaseDeadlines';

describe('setTrialSessionCalendarInteractor repeated Reporting calendar', () => {
  const TRIAL_SESSION_ID = '6805d1ab-18d0-43ec-bafb-654e83405416';
  const getCalendaredCasesForTrialSession = jest.mocked(
    getCalendaredCasesForTrialSessionMock,
  );
  const getEligibleCasesForTrialSession = jest.mocked(
    getEligibleCasesForTrialSessionMock,
  );
  const getFeatureFlagValue = jest.mocked(getFeatureFlagValueMock);
  const getTrialSessionById = jest.mocked(getTrialSessionByIdMock);
  const tryGetLocks = jest.mocked(tryGetLocksMock);
  const updateTrialSession = jest.mocked(updateTrialSessionMock);
  const upsertCaseDeadlines = jest.mocked(upsertCaseDeadlinesMock);
  const upsertCases = jest.mocked(upsertCasesMock);
  const REPORTING_DUE_DATE = '2025-12-01T05:00:00.000Z';
  const MOCK_REPORTING_TRIAL: RawTrialSession = {
    caseOrder: [
      {
        addedToSessionAt: '',
        docketNumber: '102-19',
        isHearing: false,
        isManuallyAdded: true,
        removedFromTrial: false,
      },
    ],
    chambersPhoneNumber: '1111111',
    estimatedEndDate: REPORTING_DUE_DATE,
    hasNottBeenServed: false,
    isCalendared: false,
    judge: {
      name: 'Sarah Jane',
      userId: '822366b7-e47c-413e-811f-d29113d09b06',
    },
    maxCases: 100,
    paperServicePdfs: [],
    proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
    sessionScope: 'Location-based',
    sessionStatus: '',
    sessionType: SESSION_TYPES.regular,
    startDate: REPORTING_DUE_DATE,
    term: 'Fall',
    termYear: '2025',
    trialLocation: 'Birmingham, Alabama',
    trialSessionId: TRIAL_SESSION_ID,
  };
  const setCalendar = (): Promise<void> =>
    setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'test-connection',
        trialSessionId: TRIAL_SESSION_ID,
      },
      mockPetitionsClerkUser,
    );
  const getNotificationMessage = (): NotificationMessage =>
    applicationContext.getNotificationGateway().sendNotificationToUser.mock
      .calls[0][0].message;

  beforeEach(() => {
    getFeatureFlagValue.mockResolvedValue(true);
    getTrialSessionById.mockResolvedValue(MOCK_REPORTING_TRIAL);
    getCalendaredCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        docketNumber: '102-19',
        qcCompleteForTrial: { [TRIAL_SESSION_ID]: true },
      },
    ] as unknown as RawCaseAndCaseOrder[]);
    getEligibleCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        qcCompleteForTrial: { [TRIAL_SESSION_ID]: true },
      },
    ]);
  });

  it('should surface an error without writing when the Reporting calendar is already set', async () => {
    getTrialSessionById.mockResolvedValue({
      ...MOCK_REPORTING_TRIAL,
      isCalendared: true,
      sessionStatus: 'Open',
    });

    await setCalendar();

    expect(getNotificationMessage()).toEqual({
      action: 'set_trial_session_calendar_error',
      message:
        'Error setting trial session calendar: This Reporting calendar is already set.',
    });
    expect(updateTrialSession).not.toHaveBeenCalled();
    expect(upsertCases).not.toHaveBeenCalled();
    expect(upsertCaseDeadlines).not.toHaveBeenCalled();
  });

  it('should surface an error without writing when another request sets the Reporting calendar before the session lock is acquired', async () => {
    getTrialSessionById
      .mockResolvedValueOnce(MOCK_REPORTING_TRIAL)
      .mockResolvedValueOnce({
        ...MOCK_REPORTING_TRIAL,
        isCalendared: true,
        sessionStatus: 'Open',
      });

    await setCalendar();

    expect(tryGetLocks.mock.calls[0][0].identifiers).toEqual([
      `trial-session|${TRIAL_SESSION_ID}`,
    ]);
    expect(getNotificationMessage()).toEqual({
      action: 'set_trial_session_calendar_error',
      message:
        'Error setting trial session calendar: This Reporting calendar is already set.',
    });
    expect(upsertCases).not.toHaveBeenCalled();
    expect(upsertCaseDeadlines).not.toHaveBeenCalled();
  });

  it('should surface an error without writing when the Reporting session is locked', async () => {
    tryGetLocks.mockResolvedValueOnce([
      {
        identifier: `trial-session|${TRIAL_SESSION_ID}`,
        successfullyLocked: false,
      },
    ]);

    await setCalendar();

    expect(getNotificationMessage().action).toEqual(
      'set_trial_session_calendar_error',
    );
    expect(upsertCases).not.toHaveBeenCalled();
    expect(upsertCaseDeadlines).not.toHaveBeenCalled();
  });
});
