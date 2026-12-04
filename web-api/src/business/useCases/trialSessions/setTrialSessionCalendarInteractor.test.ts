import '@web-api/persistence/postgres/caseDeadlines/mocks.jest';
import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/messages/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import '@web-api/persistence/postgres/trialSessions/mocks.jest';
jest.mock(
  '@web-api/persistence/postgres/caseDeadlines/trialSessionCalendarInteractorUtils.ts',
);
jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);
jest.mock('@web-api/persistence/postgres/featureFlag/getFeatureFlagValue');
import { MOCK_CASE } from '@shared/test/mockCase';
import {
  HIGH_PRIORITY_SUFFIXES,
  CASE_STATUS_TYPES,
  SESSION_TYPES,
  TRIAL_SESSION_PROCEEDING_TYPES,
  AUTOMATIC_BLOCKED_REASONS,
} from '@shared/business/entities/EntityConstants';
import { NotificationMessage } from '@web-api/notifications/sendNotificationToUserTypes';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import {
  mockPetitionerUser,
  mockPetitionsClerkUser,
} from '@shared/test/mockAuthUsers';
import { setTrialSessionCalendarInteractor } from './setTrialSessionCalendarInteractor';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { getEligibleCasesForTrialSession as getEligibleCasesForTrialSessionMock } from '@web-api/persistence/postgres/cases/getEligibleCasesForTrialSession';
import { upsertCases as upsertCasesMock } from '@web-api/persistence/postgres/cases/upsertCases';
import { updateCaseAndAssociations as updateCaseAndAssociationsMock } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { tryGetLocks as tryGetLocksMock } from '@web-api/persistence/postgres/utils/operation/tryGetLocks';
import {
  getCalendaredCasesForTrialSession as getCalendaredCasesForTrialSessionMock,
  RawCaseAndCaseOrder,
} from '@web-api/persistence/postgres/trialSessions/getCalendaredCasesForTrialSession';
import { getTrialSessionById as getTrialSessionByIdMock } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';
import { updateTrialSession as updateTrialSessionMock } from '@web-api/persistence/postgres/trialSessions/updateTrialSession';
import { createOrUpdateTrialSessionCases as createOrUpdateTrialSessionCasesMock } from '@web-api/persistence/postgres/trialSessions/createOrUpdateTrialSessionCases';
import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { PENDING_DOCKET_ENTRY } from '@shared/test/mockDocketEntry';
import { getFeatureFlagValue as getFeatureFlagValueMock } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValue';
import { upsertCaseDeadlines as upsertCaseDeadlinesMock } from '@web-api/persistence/postgres/caseDeadlines/upsertCaseDeadlines';

describe('setTrialSessionCalendarInteractor', () => {
  const TRIAL_SESSION_ID = '6805d1ab-18d0-43ec-bafb-654e83405416';
  const AUTOMATIC_BLOCK_FIELDS = {
    automaticBlocked: true,
    automaticBlockedDate: '2020-01-01T00:00:00.000Z',
    automaticBlockedReason: AUTOMATIC_BLOCKED_REASONS.pending,
  };
  const CLEARED_AUTOMATIC_BLOCK_FIELDS = {
    automaticBlocked: false,
    automaticBlockedDate: undefined,
    automaticBlockedReason: undefined,
  };

  const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
  const getEligibleCasesForTrialSession = jest.mocked(
    getEligibleCasesForTrialSessionMock,
  );
  const upsertCases = jest.mocked(upsertCasesMock);
  const updateCaseAndAssociations = jest.mocked(updateCaseAndAssociationsMock);
  const tryGetLocks = jest.mocked(tryGetLocksMock);
  const getCalendaredCasesForTrialSession = jest.mocked(
    getCalendaredCasesForTrialSessionMock,
  );
  const createOrUpdateTrialSessionCases = jest.mocked(
    createOrUpdateTrialSessionCasesMock,
  );
  const getTrialSessionById = jest.mocked(getTrialSessionByIdMock);
  const updateTrialSession = jest.mocked(updateTrialSessionMock);
  const getFeatureFlagValue = jest.mocked(getFeatureFlagValueMock);
  const upsertCaseDeadlines = jest.mocked(upsertCaseDeadlinesMock);
  const MOCK_TRIAL: RawTrialSession = {
    chambersPhoneNumber: '1111111',
    joinPhoneNumber: '0987654321',
    judge: {
      name: 'Sarah Jane',
      userId: '822366b7-e47c-413e-811f-d29113d09b06',
    },
    maxCases: 100,
    meetingId: '1234567890',
    password: 'abcdefg',
    proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.remote,
    sessionType: SESSION_TYPES.regular,
    startDate: '2025-12-01T00:00:00.000Z',
    term: 'Fall',
    termYear: '2025',
    trialLocation: 'Birmingham, Alabama',
    trialSessionId: '',
    isCalendared: false,
    caseOrder: [
      {
        docketNumber: '102-19',
        addedToSessionAt: '',
        isManuallyAdded: true,
        removedFromTrial: false,
        isHearing: false,
      },
    ],
    hasNottBeenServed: false,
    sessionScope: 'Location-based',
    sessionStatus: '',
    paperServicePdfs: [],
  };

  beforeEach(() => {
    getCaseByDocketNumber.mockResolvedValue(MOCK_CASE);
  });

  beforeEach(() => {
    getTrialSessionById.mockResolvedValue(MOCK_TRIAL);
    updateCaseAndAssociations.mockResolvedValue({} as RawCase);
  });

  it('throws an exception when there is a permissions issue', async () => {
    getEligibleCasesForTrialSession.mockResolvedValue([MOCK_CASE]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hellomom',
        trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
      },
      mockPetitionerUser,
    );

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message.action,
    ).toEqual('set_trial_session_calendar_error');
  });

  it('should set a trial session to "calendared" and calendar all cases that have been QCed', async () => {
    getCalendaredCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        docketNumber: '102-19',
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': true,
        },
      },
    ] as unknown as RawCaseAndCaseOrder[]);
    getEligibleCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': true,
        },
      },
    ]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hellomom',
        trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
      },
      mockPetitionsClerkUser,
    );

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message.action,
    ).toEqual('set_trial_session_calendar_complete');
    expect(
      updateTrialSession.mock.calls[0][0].trialSessionToUpdate.isCalendared,
    ).toEqual(true);
    expect(upsertCases).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          docketNumber: '102-19',
          status: CASE_STATUS_TYPES.calendared,
        }),
        expect.objectContaining({
          docketNumber: MOCK_CASE.docketNumber,
          status: CASE_STATUS_TYPES.calendared,
        }),
      ]),
    );
  });

  it('should set a trial session to "calendared" and remove cases from the trial session that have not been QCed', async () => {
    getCalendaredCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        docketNumber: '102-19',
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': false,
        },
        trialDate: '2020-08-28T01:49:58.121Z',
        trialLocation: 'Birmingham, Alabama',
        trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
        trialTime: '11:00',
      },
    ] as unknown as RawCaseAndCaseOrder[]);
    getEligibleCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': false,
        },
      },
    ]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hi',
        trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
      },
      mockPetitionsClerkUser,
    );

    expect(upsertCases.mock.calls[0][0][0]).toMatchObject({
      docketNumber: '102-19',
      trialDate: undefined,
      trialLocation: undefined,
      trialSessionId: undefined,
      trialTime: undefined,
    });
    expect(
      updateTrialSession.mock.calls[0][0].trialSessionToUpdate.isCalendared,
    ).toEqual(true);
  });

  it('should throw a ServiceUnavailableError if the Case is currently locked', async () => {
    tryGetLocks.mockResolvedValueOnce([
      { successfullyLocked: false, identifier: 'abc' },
    ]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hi',
        trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
      },
      mockPetitionsClerkUser,
    );

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message.action,
    ).toEqual('set_trial_session_calendar_error');
    expect(getCaseByDocketNumber).not.toHaveBeenCalled();
  });

  it('should acquire a lock on the case', async () => {
    getCalendaredCasesForTrialSession.mockResolvedValueOnce([]);
    getEligibleCasesForTrialSession.mockResolvedValueOnce([
      {
        ...MOCK_CASE,
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': true,
        },
      },
    ]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hi',
        trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
      },
      mockPetitionsClerkUser,
    );

    expect(tryGetLocks).toHaveBeenCalledWith(
      expect.objectContaining({
        identifiers: [`case|${MOCK_CASE.docketNumber}`],
      }),
    );
  });

  it('should sort eligible cases in the correct priority order (highPriority, docketNumberSuffix) before calendaring them', async () => {
    const hpSuffixDocketNumber = '101-20';
    const regularDocketNumber1 = '103-20';
    const regularDocketNumber2 = '104-20';

    getCalendaredCasesForTrialSession.mockResolvedValue([]);

    getEligibleCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        docketNumber: hpSuffixDocketNumber,
        docketNumberSuffix: HIGH_PRIORITY_SUFFIXES[0],
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': true,
        },
      },
      {
        ...MOCK_CASE,
        docketNumber: regularDocketNumber1,
        docketNumberSuffix: 'NotHighPriority',
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': true,
        },
      },
      {
        ...MOCK_CASE,
        docketNumber: regularDocketNumber2,
        docketNumberSuffix: 'AlsoNotHighPriority',
        qcCompleteForTrial: {
          '6805d1ab-18d0-43ec-bafb-654e83405416': true,
        },
      },
    ]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hi',
        trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
      },
      mockPetitionsClerkUser,
    );

    const updatedDocketNumbers = upsertCases.mock.calls[0][0].map(
      c => c.docketNumber,
    );

    expect(updatedDocketNumbers).toEqual([
      hpSuffixDocketNumber,
      regularDocketNumber1,
      regularDocketNumber2,
    ]);

    const calendaredDocketNumbers =
      createOrUpdateTrialSessionCases.mock.calls[0][0].trialSessionCases.map(
        tsc => tsc.docketNumber,
      );

    expect(calendaredDocketNumbers).toEqual([
      hpSuffixDocketNumber,
      regularDocketNumber1,
      regularDocketNumber2,
    ]);
  });

  it('should clear automatic block fields for eligible cases when setting the calendar', async () => {
    const eligibleDocketNumber = '103-20';

    getCalendaredCasesForTrialSession.mockResolvedValue([]);
    getEligibleCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        docketNumber: eligibleDocketNumber,
        ...AUTOMATIC_BLOCK_FIELDS,
        qcCompleteForTrial: {
          [TRIAL_SESSION_ID]: true,
        },
      },
    ]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hi',
        trialSessionId: TRIAL_SESSION_ID,
      },
      mockPetitionsClerkUser,
    );

    expect(upsertCases).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          docketNumber: eligibleDocketNumber,
          ...CLEARED_AUTOMATIC_BLOCK_FIELDS,
        }),
      ]),
    );
  });

  it('should clear automatic block fields for manually added QC-complete cases when setting the calendar', async () => {
    const manuallyAddedDocketNumber = '102-19';

    getCalendaredCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        docketNumber: manuallyAddedDocketNumber,
        ...AUTOMATIC_BLOCK_FIELDS,
        qcCompleteForTrial: {
          [TRIAL_SESSION_ID]: true,
        },
      },
    ] as unknown as RawCaseAndCaseOrder[]);
    getEligibleCasesForTrialSession.mockResolvedValue([]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hi',
        trialSessionId: TRIAL_SESSION_ID,
      },
      mockPetitionsClerkUser,
    );

    expect(upsertCases).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          docketNumber: manuallyAddedDocketNumber,
          ...CLEARED_AUTOMATIC_BLOCK_FIELDS,
        }),
      ]),
    );
  });

  it('should restore automatic block fields for manually added QC-incomplete cases removed when setting the calendar', async () => {
    const manuallyAddedDocketNumber = '102-19';

    getCalendaredCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        docketNumber: manuallyAddedDocketNumber,
        ...CLEARED_AUTOMATIC_BLOCK_FIELDS,
        docketEntries: [PENDING_DOCKET_ENTRY],
        qcCompleteForTrial: {
          [TRIAL_SESSION_ID]: false,
        },
        trialDate: '2020-08-28T01:49:58.121Z',
        trialLocation: 'Birmingham, Alabama',
        trialSessionId: TRIAL_SESSION_ID,
        trialTime: '11:00',
      },
    ] as unknown as RawCaseAndCaseOrder[]);
    getEligibleCasesForTrialSession.mockResolvedValue([]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'hi',
        trialSessionId: TRIAL_SESSION_ID,
      },
      mockPetitionsClerkUser,
    );

    expect(upsertCases).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          docketNumber: manuallyAddedDocketNumber,
          trialDate: undefined,
          trialSessionId: undefined,
          automaticBlocked: true,
          automaticBlockedReason: AUTOMATIC_BLOCKED_REASONS.pending,
        }),
      ]),
    );
  });
  it('should surface a not found error without writing when the trial session does not exist', async () => {
    getTrialSessionById.mockResolvedValue(undefined);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'test-connection',
        trialSessionId: TRIAL_SESSION_ID,
      },
      mockPetitionsClerkUser,
    );

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message,
    ).toEqual({
      action: 'set_trial_session_calendar_error',
      message: `Error setting trial session calendar: Trial session ${TRIAL_SESSION_ID} was not found.`,
    });
    expect(updateTrialSession).not.toHaveBeenCalled();
    expect(upsertCases).not.toHaveBeenCalled();
  });

  it.each([
    {
      expectedFields: 'meetingId, judge',
      overrides: { judge: undefined, meetingId: undefined },
      proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.remote,
    },
    {
      expectedFields: 'address1, city, state, postalCode',
      overrides: {
        joinPhoneNumber: undefined,
        meetingId: undefined,
        password: undefined,
      },
      proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
    },
  ])(
    'should surface an error without writing when the $proceedingType session is missing $expectedFields',
    async ({ expectedFields, overrides, proceedingType }) => {
      getTrialSessionById.mockResolvedValue({
        ...MOCK_TRIAL,
        ...overrides,
        proceedingType,
      });

      await setTrialSessionCalendarInteractor(
        applicationContext,
        {
          clientConnectionId: 'test-connection',
          trialSessionId: TRIAL_SESSION_ID,
        },
        mockPetitionsClerkUser,
      );

      expect(
        applicationContext.getNotificationGateway().sendNotificationToUser.mock
          .calls[0][0].message,
      ).toEqual({
        action: 'set_trial_session_calendar_error',
        message: `Error setting trial session calendar: The following are required to set a calendar: ${expectedFields}.`,
      });
      expect(updateTrialSession).not.toHaveBeenCalled();
      expect(upsertCases).not.toHaveBeenCalled();
    },
  );

  it('should not create case deadlines or check the Reporting calendars feature flag when the trial session is not a Reporting session', async () => {
    getCalendaredCasesForTrialSession.mockResolvedValue([]);
    getEligibleCasesForTrialSession.mockResolvedValue([
      {
        ...MOCK_CASE,
        qcCompleteForTrial: { [TRIAL_SESSION_ID]: true },
      },
    ]);

    await setTrialSessionCalendarInteractor(
      applicationContext,
      {
        clientConnectionId: 'test-connection',
        trialSessionId: TRIAL_SESSION_ID,
      },
      mockPetitionsClerkUser,
    );

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message.action,
    ).toEqual('set_trial_session_calendar_complete');
    expect(getFeatureFlagValue).not.toHaveBeenCalled();
    expect(upsertCaseDeadlines).not.toHaveBeenCalled();
  });

  describe('Reporting trial sessions', () => {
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

    it('should surface an error without writing when the Reporting calendars feature flag is off', async () => {
      getFeatureFlagValue.mockResolvedValue(false);

      await setCalendar();

      expect(getFeatureFlagValue).toHaveBeenCalledWith('reporting-calendars');
      expect(getNotificationMessage()).toEqual({
        action: 'set_trial_session_calendar_error',
        message:
          'Error setting trial session calendar: Setting a Reporting calendar is not enabled.',
      });
      expect(updateTrialSession).not.toHaveBeenCalled();
      expect(upsertCases).not.toHaveBeenCalled();
      expect(upsertCaseDeadlines).not.toHaveBeenCalled();
    });

    it('should surface an error without writing when the Reporting session does not have a judge', async () => {
      getTrialSessionById.mockResolvedValue({
        ...MOCK_REPORTING_TRIAL,
        judge: undefined,
      });

      await setCalendar();

      expect(getNotificationMessage()).toEqual({
        action: 'set_trial_session_calendar_error',
        message:
          'Error setting trial session calendar: The following are required to set a calendar: judge.',
      });
      expect(updateTrialSession).not.toHaveBeenCalled();
      expect(upsertCases).not.toHaveBeenCalled();
      expect(upsertCaseDeadlines).not.toHaveBeenCalled();
    });

    it('should set the Reporting session as calendared and calendar the QC complete cases with the session judge', async () => {
      await setCalendar();

      expect(getNotificationMessage()).toEqual({
        action: 'set_trial_session_calendar_complete',
        trialSessionId: TRIAL_SESSION_ID,
      });
      expect(
        updateTrialSession.mock.calls[0][0].trialSessionToUpdate,
      ).toMatchObject({
        isCalendared: true,
        proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
      });
      const calendaredCase = {
        associatedJudge: 'Sarah Jane',
        associatedJudgeId: '822366b7-e47c-413e-811f-d29113d09b06',
        status: CASE_STATUS_TYPES.calendared,
        trialDate: REPORTING_DUE_DATE,
        trialSessionId: TRIAL_SESSION_ID,
      };
      expect(upsertCases).toHaveBeenCalledWith([
        expect.objectContaining({ ...calendaredCase, docketNumber: '102-19' }),
        expect.objectContaining({
          ...calendaredCase,
          docketNumber: MOCK_CASE.docketNumber,
        }),
      ]);
    });

    it('should create a "PTMs Due" deadline on the session due date, linked to the session, for each calendared case', async () => {
      await setCalendar();

      const expectedDeadline = {
        associatedJudge: 'Sarah Jane',
        associatedJudgeId: '822366b7-e47c-413e-811f-d29113d09b06',
        caseDeadlineId: expect.any(String),
        deadlineDate: REPORTING_DUE_DATE,
        description: 'PTMs Due',
        entityName: 'CaseDeadline',
        trialSessionId: TRIAL_SESSION_ID,
      };
      expect(upsertCaseDeadlines).toHaveBeenCalledTimes(1);
      expect(upsertCaseDeadlines.mock.calls[0][0]).toEqual([
        expect.objectContaining({
          ...expectedDeadline,
          docketNumber: '102-19',
        }),
        expect.objectContaining({
          ...expectedDeadline,
          docketNumber: MOCK_CASE.docketNumber,
        }),
      ]);
    });

    it('should NOT create a deadline for a manually added case that is removed because it is not QC complete', async () => {
      getCalendaredCasesForTrialSession.mockResolvedValue([
        {
          ...MOCK_CASE,
          docketNumber: '102-19',
          qcCompleteForTrial: { [TRIAL_SESSION_ID]: false },
        },
      ] as unknown as RawCaseAndCaseOrder[]);

      await setCalendar();

      expect(
        upsertCaseDeadlines.mock.calls[0][0].map(
          deadline => deadline.docketNumber,
        ),
      ).toEqual([MOCK_CASE.docketNumber]);
    });

    it('should carry the lead docket number onto the deadline of a consolidated case', async () => {
      getCalendaredCasesForTrialSession.mockResolvedValue([]);
      getEligibleCasesForTrialSession.mockResolvedValue([
        {
          ...MOCK_CASE,
          leadDocketNumber: '101-18',
          qcCompleteForTrial: { [TRIAL_SESSION_ID]: true },
        },
      ]);

      await setCalendar();

      expect(upsertCaseDeadlines.mock.calls[0][0]).toEqual([
        expect.objectContaining({
          docketNumber: MOCK_CASE.docketNumber,
          leadDocketNumber: '101-18',
        }),
      ]);
    });

    it('should set the calendar without creating deadlines when no cases are QC complete', async () => {
      getCalendaredCasesForTrialSession.mockResolvedValue([]);
      getEligibleCasesForTrialSession.mockResolvedValue([]);

      await setCalendar();

      expect(getNotificationMessage().action).toEqual(
        'set_trial_session_calendar_complete',
      );
      expect(
        updateTrialSession.mock.calls[0][0].trialSessionToUpdate.isCalendared,
      ).toEqual(true);
      expect(upsertCaseDeadlines).not.toHaveBeenCalled();
    });
  });
});
