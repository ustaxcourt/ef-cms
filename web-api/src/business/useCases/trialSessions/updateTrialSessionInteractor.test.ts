jest.mock('@web-api/persistence/postgres/featureFlag/getFeatureFlagValue');
import { getFeatureFlagValue } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValue';
jest.mock(
  '@web-api/business/useCases/trialSessions/updateTrialSessionInteractorHelper',
);
jest.mock(
  '@shared/business/utilities/trialSession/shouldGenerateNoticeOfChangeTrialLocation',
);
jest.mock(
  '@shared/business/utilities/trialSession/shouldGenerateNoticeOfChangeTrialStartDate',
);
jest.mock(
  '@web-api/business/useCaseHelper/trialSessions/associateSwingTrialSessions',
);
jest.mock('@web-api/business/useCaseHelper/saveFileAndGenerateUrl');
jest.mock('@web-api/notifications/sendNotificationToUser');
jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);

import '@web-api/persistence/postgres/utils/mocks.jest';
import '@web-api/persistence/postgres/trialSessions/mocks.jest';
import '@web-api/persistence/postgres/caseCorrespondences/mocks.jest';
import '@web-api/persistence/postgres/caseDeadlines/mocks.jest';
import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import {
  RawTrialSession,
  TCaseOrder,
  TrialSession,
} from '@shared/business/entities/trialSessions/TrialSession';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { shouldGenerateNoticeOfChangeTrialLocation } from '@shared/business/utilities/trialSession/shouldGenerateNoticeOfChangeTrialLocation';
import { getUniqueId } from '@shared/sharedAppContext';
import {
  mockCaseServicesSupervisorUser,
  mockDocketClerkUser,
  mockTrialClerkUser,
} from '@shared/test/mockAuthUsers';
import { MOCK_TRIAL_INPERSON } from '@shared/test/mockTrial';
import {
  determineEntitiesToLock,
  updateTrialSession,
} from '@web-api/business/useCases/trialSessions/updateTrialSessionInteractor';

import {
  shouldCreateWorkingCopyForNewJudge,
  createWorkingCopyForNewUserOnSession,
  shouldCreateWorkingCopyForNewTrialClerk,
  shouldGenerateNoticeOfChangeToInPersonProceeding,
  shouldGenerateNoticeOfChangeOfTrialJudge,
  updateCasesAndSetNoticeOfChange,
  getPaperServicePdfName,
  shouldGenerateNoticeOfChangeToRemoteProceeding,
} from '@web-api/business/useCases/trialSessions/updateTrialSessionInteractorHelper';
import { cloneDeep } from 'lodash';
import { sendNotificationToUser } from '@web-api/notifications/sendNotificationToUser';
import { associateSwingTrialSessions } from '@web-api/business/useCaseHelper/trialSessions/associateSwingTrialSessions';
import { saveFileAndGenerateUrl } from '@web-api/business/useCaseHelper/saveFileAndGenerateUrl';
import { getTrialSessionById as getTrialSessionByIdMock } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';
import { updateTrialSession as updateTrialSessionMock } from '@web-api/persistence/postgres/trialSessions/updateTrialSession';
import { updateCaseAndAssociations as updateCaseAndAssociationsMock } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import {
  calculateISODate,
  createISODateString,
} from '@shared/business/utilities/DateHandler';
import { shouldGenerateNoticeOfChangeTrialStartDate } from '@shared/business/utilities/trialSession/shouldGenerateNoticeOfChangeTrialStartDate';
import { MOCK_CASE } from '@shared/test/mockCase';
import { Case } from '@shared/business/entities/cases/Case';

const getTrialSessionById = jest.mocked(getTrialSessionByIdMock);
const updateTrialSessionMocked = jest.mocked(updateTrialSessionMock);

describe('updateTrialSessionInteractor', () => {
  const updateCaseAndAssociations = jest.mocked(updateCaseAndAssociationsMock);

  describe('updateTrialSession', () => {
    let TEST_TRIAL_SESSION;
    const TEST_TRIAL_SESSION_ID = getUniqueId();
    const TEST_CLIENT_CONNECTION_ID = 'TEST_CLIENT_CONNECTION_ID';
    const TEST_FILE_GUID = getUniqueId();
    const TEST_TRIAL_CLERK_ID = getUniqueId();
    const MOCK_SAVE_RESULTS = 'MOCK_SAVE_RESULTS';
    const MOCK_FILE_URL = 'MOCK_FILE_URL';
    const tomorrow = calculateISODate({
      dateString: createISODateString(),
      howMuch: 1,
      units: 'days',
    });

    beforeEach(() => {
      TEST_TRIAL_SESSION = cloneDeep(MOCK_TRIAL_INPERSON);

      updateTrialSessionMocked.mockResolvedValue(undefined);

      (updateCasesAndSetNoticeOfChange as jest.Mock).mockReturnValue({
        paperServicePdfsCombined: {
          getPageCount: () => 1,
          save: () => MOCK_SAVE_RESULTS,
        },
        updatedCasesToSave: [],
        sendEmailCalls: [],
      });

      (saveFileAndGenerateUrl as jest.Mock).mockReturnValue({
        fileId: TEST_FILE_GUID,
        url: MOCK_FILE_URL,
      });

      (getPaperServicePdfName as jest.Mock).mockReturnValue('TEST_PDF_NAME');
    });

    it('should throw an "Unauthorized" error when authorizedUser is not provided', async () => {
      await expect(
        updateTrialSession(applicationContext, {} as any, undefined),
      ).rejects.toThrow('Unauthorized');
    });

    it('should update estimated end date if CSS user and start date is in the past', async () => {
      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        isCalendared: true,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '2000-03-01T21:40:46.415Z',
      });

      await updateTrialSession(
        applicationContext,
        {
          trialSession: {
            ...TEST_TRIAL_SESSION,
            isCalendared: true,
            trialSessionId: TEST_TRIAL_SESSION_ID,
            startDate: '2000-03-01T21:40:46.415Z',
            estimatedEndDate: '2000-04-01T21:40:46.415Z',
          },
          clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        },
        mockCaseServicesSupervisorUser,
      );

      const updateTrialSessionCalls = updateTrialSessionMocked.mock.calls;
      expect(updateTrialSessionCalls.length).toEqual(1);
      expect(updateTrialSessionCalls[0][0].trialSessionToUpdate).toMatchObject({
        estimatedEndDate: '2000-04-01T21:40:46.415Z',
      });
    });

    it('should throw an error if the non CSS user tries to edit any field when start date is today or in the past', async () => {
      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '2000-03-01T21:40:46.415Z',
        estimatedEndDate: tomorrow,
      });

      await expect(
        updateTrialSession(
          applicationContext,
          {
            trialSession: {
              trialSessionId: TEST_TRIAL_SESSION_ID,
              startDate: '2001-03-01T21:40:46.415Z',
              estimatedEndDate: tomorrow,
            } as RawTrialSession,
            clientConnectionId: TEST_CLIENT_CONNECTION_ID,
          },
          mockTrialClerkUser,
        ),
      ).rejects.toThrow(
        'Trial session cannot be updated after its start date and you are not a case services supervisor.',
      );
    });

    it('should throw an error if CSS user tries to edit a non-calendared session after start date', async () => {
      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        isCalendared: false,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '2000-03-01T21:40:46.415Z',
      });

      await expect(
        updateTrialSession(
          applicationContext,
          {
            trialSession: {
              ...TEST_TRIAL_SESSION,
              isCalendared: false,
              trialSessionId: TEST_TRIAL_SESSION_ID,
              startDate: '2000-03-01T21:40:46.415Z',
              estimatedEndDate: '2000-04-01T21:40:46.415Z',
            },
            clientConnectionId: TEST_CLIENT_CONNECTION_ID,
          },
          mockCaseServicesSupervisorUser,
        ),
      ).rejects.toThrow(
        'Non-calendared trial sessions cannot be updated after their start date.',
      );
    });

    it('should throw an error if CSS user tries to edit non allowed field when start date is today or in the past', async () => {
      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        address1: 'old',
        isCalendared: true,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '2000-03-01T21:40:46.415Z',
        estimatedEndDate: tomorrow,
      });

      await expect(
        updateTrialSession(
          applicationContext,
          {
            trialSession: {
              address1: 'new',
              trialSessionId: TEST_TRIAL_SESSION_ID,
              startDate: '2000-03-01T21:40:46.415Z',
              estimatedEndDate: tomorrow,
            } as RawTrialSession,
            clientConnectionId: TEST_CLIENT_CONNECTION_ID,
          },
          mockCaseServicesSupervisorUser,
        ),
      ).rejects.toThrow('Unauthorized changes: address1');
    });

    it('should throw an error if user tries to update start date to a past date', async () => {
      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: tomorrow,
      });

      await expect(
        updateTrialSession(
          applicationContext,
          {
            trialSession: {
              trialSessionId: TEST_TRIAL_SESSION_ID,
              startDate: '2000-03-01T21:40:46.415Z',
            } as RawTrialSession,
            clientConnectionId: TEST_CLIENT_CONNECTION_ID,
          },
          mockTrialClerkUser,
        ),
      ).rejects.toThrow(
        'Cannot change the start date to today or a past date.',
      );
    });

    it('should throw an error if user tries to update start date to today', async () => {
      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: tomorrow,
      });
      await expect(
        updateTrialSession(
          applicationContext,
          {
            trialSession: {
              trialSessionId: TEST_TRIAL_SESSION_ID,
              startDate: createISODateString(),
            } as RawTrialSession,
            clientConnectionId: TEST_CLIENT_CONNECTION_ID,
          },
          mockTrialClerkUser,
        ),
      ).rejects.toThrow(
        'Cannot change the start date to today or a past date.',
      );
    });

    it('should call "createWorkingCopyForNewUserOnSession" for new judge and new trial clerk', async () => {
      (shouldCreateWorkingCopyForNewJudge as jest.Mock).mockReturnValue(true);

      (shouldCreateWorkingCopyForNewTrialClerk as jest.Mock).mockReturnValue(
        true,
      );

      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '9999-03-01T21:40:46.415Z',
      });

      await updateTrialSession(
        applicationContext,
        {
          trialSession: {
            ...TEST_TRIAL_SESSION,
            trialSessionId: TEST_TRIAL_SESSION_ID,
            trialClerk: {
              userId: TEST_TRIAL_CLERK_ID,
              name: 'TEST_TRIAL_CLERK_NAME',
            },
          } as unknown as RawTrialSession,
          clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        },
        mockCaseServicesSupervisorUser,
      );

      const workingCopyCalls = (
        createWorkingCopyForNewUserOnSession as jest.Mock
      ).mock.calls;

      expect(workingCopyCalls.length).toEqual(2);
      expect(workingCopyCalls[0][0].userId).toEqual(
        TEST_TRIAL_SESSION.judge?.userId,
      );
      expect(workingCopyCalls[1][0].userId).toEqual(TEST_TRIAL_CLERK_ID);
    });

    it('should not call "createWorkingCopyForNewUserOnSession" when the flags are false', async () => {
      (shouldCreateWorkingCopyForNewJudge as jest.Mock).mockReturnValue(false);

      (shouldCreateWorkingCopyForNewTrialClerk as jest.Mock).mockReturnValue(
        false,
      );

      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '9999-03-01T21:40:46.415Z',
      });

      await updateTrialSession(
        applicationContext,
        {
          trialSession: {
            ...TEST_TRIAL_SESSION,
            trialSessionId: TEST_TRIAL_SESSION_ID,
            trialClerk: {
              userId: TEST_TRIAL_CLERK_ID,
              name: 'TEST_TRIAL_CLERK_NAME',
            },
          } as unknown as RawTrialSession,
          clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        },
        mockCaseServicesSupervisorUser,
      );

      const workingCopyCalls = (
        createWorkingCopyForNewUserOnSession as jest.Mock
      ).mock.calls;

      expect(workingCopyCalls.length).toEqual(0);
    });

    it('should generate all the notices for each case, make send email calls, and update cases and trial session', async () => {
      (
        shouldGenerateNoticeOfChangeToInPersonProceeding as jest.Mock
      ).mockReturnValue(true);

      (shouldGenerateNoticeOfChangeOfTrialJudge as jest.Mock).mockReturnValue(
        true,
      );

      (
        shouldGenerateNoticeOfChangeToRemoteProceeding as jest.Mock
      ).mockReturnValue(true);

      (shouldGenerateNoticeOfChangeTrialLocation as jest.Mock).mockReturnValue(
        true,
      );

      (shouldGenerateNoticeOfChangeTrialStartDate as jest.Mock).mockReturnValue(
        true,
      );

      const mockSendEmailCall = jest.fn();

      const mockCase = new Case(
        { ...MOCK_CASE, docketNumber: '111-25' },
        { authorizedUser: mockCaseServicesSupervisorUser },
      );

      (updateCasesAndSetNoticeOfChange as jest.Mock).mockReturnValue({
        paperServicePdfsCombined: {
          getPageCount: () => 1,
          save: () => MOCK_SAVE_RESULTS,
        },
        updatedCasesToSave: [mockCase],
        sendEmailCalls: [mockSendEmailCall],
      });

      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '9999-03-01T21:40:46.415Z',
        caseOrder: [{ docketNumber: '111-25' }],
      });

      await updateTrialSession(
        applicationContext,
        {
          trialSession: {
            ...TEST_TRIAL_SESSION,
            trialSessionId: TEST_TRIAL_SESSION_ID,
            trialClerk: {
              userId: TEST_TRIAL_CLERK_ID,
              name: 'TEST_TRIAL_CLERK_NAME',
            },
          } as unknown as RawTrialSession,
          clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        },
        mockCaseServicesSupervisorUser,
      );

      const updateCasesAndSetNoticeOfChangeCalls = (
        updateCasesAndSetNoticeOfChange as jest.Mock
      ).mock.calls;

      expect(updateCasesAndSetNoticeOfChangeCalls.length).toEqual(1);
      expect(updateCasesAndSetNoticeOfChangeCalls[0][0]).toMatchObject({
        shouldIssueNoticeOfChangeOfTrialJudge: true,
        shouldSetNoticeOfChangeToInPersonProceeding: true,
        shouldSetNoticeOfChangeToRemoteProceeding: true,
        shouldSetNoticeOfTrialSessionLocationChange: true,
        shouldSetNoticeOfTrialSessionStartDateChange: true,
      });

      const saveFileAndGenerateUrlCalls = (saveFileAndGenerateUrl as jest.Mock)
        .mock.calls;

      expect(saveFileAndGenerateUrlCalls.length).toEqual(1);
      expect(saveFileAndGenerateUrlCalls[0][0]).toMatchObject({
        fileNamePrefix: 'paper-service-pdf/',
        file: MOCK_SAVE_RESULTS,
      });

      const updateTrialSessionCalls = updateTrialSessionMocked.mock.calls;
      expect(updateTrialSessionCalls.length).toEqual(1);
      expect(updateTrialSessionCalls[0][0].trialSessionToUpdate).toMatchObject({
        paperServicePdfs: [
          {
            fileId: TEST_FILE_GUID,
            title: 'TEST_PDF_NAME',
          },
        ],
      });

      const sendNotificationToUserCalls = (sendNotificationToUser as jest.Mock)
        .mock.calls;

      expect(sendNotificationToUserCalls.length).toEqual(1);
      expect(sendNotificationToUserCalls[0][0]).toMatchObject({
        clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        message: {
          action: 'update_trial_session_complete',
          fileId: TEST_FILE_GUID,
          hasPaper: true,
          pdfUrl: MOCK_FILE_URL,
          trialSessionId: TEST_TRIAL_SESSION_ID,
        },
        userId: mockCaseServicesSupervisorUser.userId,
      });

      expect(mockSendEmailCall).toHaveBeenCalledTimes(1);
      expect(updateCaseAndAssociations).toHaveBeenCalledTimes(1);
      expect(updateCaseAndAssociations).toHaveBeenCalledWith({
        authorizedUser: mockCaseServicesSupervisorUser,
        caseToUpdate: mockCase,
      });
    });

    it('should not generate notices if helper methods return false', async () => {
      (
        shouldGenerateNoticeOfChangeToInPersonProceeding as jest.Mock
      ).mockReturnValue(false);

      (shouldGenerateNoticeOfChangeOfTrialJudge as jest.Mock).mockReturnValue(
        false,
      );

      (
        shouldGenerateNoticeOfChangeToRemoteProceeding as jest.Mock
      ).mockReturnValue(false);

      (shouldGenerateNoticeOfChangeTrialLocation as jest.Mock).mockReturnValue(
        false,
      );

      (shouldGenerateNoticeOfChangeTrialStartDate as jest.Mock).mockReturnValue(
        false,
      );

      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '9999-03-01T21:40:46.415Z',
        caseOrder: [{ docketNumber: '111-25' }],
      });

      await updateTrialSession(
        applicationContext,
        {
          trialSession: {
            ...TEST_TRIAL_SESSION,
            trialSessionId: TEST_TRIAL_SESSION_ID,
            trialClerk: {
              userId: TEST_TRIAL_CLERK_ID,
              name: 'TEST_TRIAL_CLERK_NAME',
            },
          } as unknown as RawTrialSession,
          clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        },
        mockCaseServicesSupervisorUser,
      );

      const updateCasesAndSetNoticeOfChangeCalls = (
        updateCasesAndSetNoticeOfChange as jest.Mock
      ).mock.calls;

      expect(updateCasesAndSetNoticeOfChangeCalls.length).toEqual(1);
      expect(updateCasesAndSetNoticeOfChangeCalls[0][0]).toMatchObject({
        shouldIssueNoticeOfChangeOfTrialJudge: false,
        shouldSetNoticeOfChangeToInPersonProceeding: false,
        shouldSetNoticeOfChangeToRemoteProceeding: false,
        shouldSetNoticeOfTrialSessionLocationChange: false,
        shouldSetNoticeOfTrialSessionStartDateChange: false,
      });
    });

    it('should not update cases or send emails if there are no cases to update', async () => {
      const mockSendEmailCall = jest.fn();

      (updateCasesAndSetNoticeOfChange as jest.Mock).mockReturnValue({
        paperServicePdfsCombined: {
          getPageCount: () => 1,
          save: () => MOCK_SAVE_RESULTS,
        },
        updatedCasesToSave: [],
        sendEmailCalls: [],
      });

      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '9999-03-01T21:40:46.415Z',
        caseOrder: [],
      });

      await updateTrialSession(
        applicationContext,
        {
          trialSession: {
            ...TEST_TRIAL_SESSION,
            trialSessionId: TEST_TRIAL_SESSION_ID,
            trialClerk: {
              userId: TEST_TRIAL_CLERK_ID,
              name: 'TEST_TRIAL_CLERK_NAME',
            },
          } as unknown as RawTrialSession,
          clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        },
        mockCaseServicesSupervisorUser,
      );

      const updateCasesAndSetNoticeOfChangeCalls = (
        updateCasesAndSetNoticeOfChange as jest.Mock
      ).mock.calls;

      expect(updateCasesAndSetNoticeOfChangeCalls.length).toEqual(0);

      expect(mockSendEmailCall).not.toHaveBeenCalled();
      expect(updateCaseAndAssociations).not.toHaveBeenCalled();
    });

    it('should update associated swing trial session', async () => {
      const SWING_ID = getUniqueId();

      getTrialSessionById.mockResolvedValue({
        ...TEST_TRIAL_SESSION,
        trialSessionId: TEST_TRIAL_SESSION_ID,
        startDate: '9999-03-01T21:40:46.415Z',
        caseOrder: [{ docketNumber: '111-25' }],
      });

      await updateTrialSession(
        applicationContext,
        {
          trialSession: {
            ...TEST_TRIAL_SESSION,
            trialSessionId: TEST_TRIAL_SESSION_ID,
            trialClerk: {
              userId: TEST_TRIAL_CLERK_ID,
              name: 'TEST_TRIAL_CLERK_NAME',
            },
            swingSession: true,
            swingSessionId: SWING_ID,
          } as unknown as RawTrialSession,
          clientConnectionId: TEST_CLIENT_CONNECTION_ID,
        },
        mockCaseServicesSupervisorUser,
      );

      const associateSwingTrialSessionsCalls = (
        associateSwingTrialSessions as jest.Mock
      ).mock.calls;

      expect(associateSwingTrialSessionsCalls.length).toEqual(1);
      expect(associateSwingTrialSessionsCalls[0][0]).toMatchObject({
        swingSessionId: SWING_ID,
      });
    });
  });

  describe('determineEntitiesToLock', () => {
    beforeEach(() => {
      getTrialSessionById.mockResolvedValue({
        caseOrder: [
          { docketNumber: '333-25' },
          { docketNumber: '111-25' },
          { docketNumber: '222-25' },
        ] as TCaseOrder[],
      } as RawTrialSession);
    });

    it('should return the correct identifiers to lock', async () => {
      const TEST_TRIAL_SESSION_ID = getUniqueId();
      const results = await determineEntitiesToLock(applicationContext, {
        trialSession: {
          trialSessionId: TEST_TRIAL_SESSION_ID,
        } as TrialSession,
      });

      expect(results).toEqual({
        identifiers: [
          `trial-session|${TEST_TRIAL_SESSION_ID}`,
          'case|333-25',
          'case|111-25',
          'case|222-25',
        ],
        ttl: 900,
      });
    });

    it('should throw an error when the trial session is not found', async () => {
      const TEST_TRIAL_SESSION_ID = getUniqueId();

      getTrialSessionById.mockResolvedValue(undefined);

      await expect(
        determineEntitiesToLock(applicationContext, {
          trialSession: {
            trialSessionId: TEST_TRIAL_SESSION_ID,
          } as TrialSession,
        }),
      ).rejects.toThrow(
        `Trial session ${TEST_TRIAL_SESSION_ID} was not found.`,
      );
    });
  });
});

describe('updateTrialSession Reporting', () => {
  const linkedId = '208a959f-9526-4db5-b262-e58c476a4604';
  const tomorrow = calculateISODate({ howMuch: 1, units: 'days' });
  const currentSession: RawTrialSession = {
    ...MOCK_TRIAL_INPERSON,
    startDate: tomorrow,
    caseOrder: [],
  };
  const reportingSession: RawTrialSession = {
    ...currentSession,
    proceedingType: 'Reporting',
    address1: undefined,
    city: undefined,
    state: undefined,
    postalCode: undefined,
    startTime: undefined,
    estimatedEndDate: tomorrow,
  };
  const updateSession = (trialSession: RawTrialSession): Promise<void> =>
    updateTrialSession(
      applicationContext,
      { trialSession, clientConnectionId: 'reporting-connection' },
      mockCaseServicesSupervisorUser,
    );

  it('should lock the former swing partner before unlinking a Reporting conversion', async () => {
    getTrialSessionById.mockResolvedValue({
      ...currentSession,
      swingSessionId: linkedId,
    });
    const result = await determineEntitiesToLock(applicationContext, {
      trialSession: new TrialSession(reportingSession),
    });
    expect(result.identifiers).toEqual([
      `trial-session|${currentSession.trialSessionId}`,
      `trial-session|${linkedId}`,
    ]);
  });

  it.each([
    ['to-reporting', true, false],
    ['from-reporting', true, false],
    ['to-reporting', false, false],
    ['to-reporting', false, true],
    ['from-reporting', false, true],
    ['edit-reporting', false, true],
  ] as const)(
    'should reject %s (calendared: %s, docket clerk: %s)',
    async (change, isCalendared, docketClerk) => {
      jest.mocked(getFeatureFlagValue).mockResolvedValue(docketClerk);
      const current =
        change === 'to-reporting' ? currentSession : reportingSession;
      const trialSession =
        change === 'from-reporting' ? currentSession : reportingSession;
      getTrialSessionById.mockResolvedValue({ ...current, isCalendared });
      await expect(
        updateTrialSession(
          applicationContext,
          { trialSession, clientConnectionId: 'reporting-connection' },
          docketClerk ? mockDocketClerkUser : mockCaseServicesSupervisorUser,
        ),
      ).rejects.toHaveProperty('statusCode', docketClerk ? 403 : 400);
      expect(updateTrialSessionMocked).not.toHaveBeenCalled();
    },
  );

  it('should edit an existing Reporting session even when creation is disabled', async () => {
    jest.mocked(getFeatureFlagValue).mockResolvedValue(false);
    const reporting = { ...reportingSession, isCalendared: true };
    getTrialSessionById.mockResolvedValue(reporting);
    const notes = 'Updated session notes';
    await updateSession({ ...reporting, notes });
    expect(updateTrialSessionMocked).toHaveBeenCalledWith({
      trialSessionToUpdate: expect.objectContaining({ notes }),
    });
  });

  it('should reject invalid Reporting edits before saving associated entities', async () => {
    const reporting = { ...reportingSession, estimatedEndDate: undefined };
    getTrialSessionById.mockResolvedValue(reporting);
    await expect(updateSession(reporting)).rejects.toThrow(
      'Enter a valid due date',
    );
    expect(updateTrialSessionMocked).not.toHaveBeenCalled();
    expect(createWorkingCopyForNewUserOnSession).not.toHaveBeenCalled();
    expect(updateCasesAndSetNoticeOfChange).not.toHaveBeenCalled();
  });

  it.each(['reciprocal', 'unrelated', 'missing'])(
    'should remove a former reciprocal swing association when converting to Reporting (%s)',
    async association => {
      jest.mocked(getFeatureFlagValue).mockResolvedValue(true);
      const current = {
        ...currentSession,
        swingSession: true,
        swingSessionId: linkedId,
      };
      const linked = {
        ...MOCK_TRIAL_INPERSON,
        trialSessionId: linkedId,
        swingSessionId:
          association === 'reciprocal' ? current.trialSessionId : getUniqueId(),
        swingSession: true,
      };
      getTrialSessionById
        .mockResolvedValueOnce(current)
        .mockResolvedValueOnce(association === 'missing' ? undefined : linked);
      await updateSession(reportingSession);
      const expectedIds =
        association === 'reciprocal'
          ? [linkedId, current.trialSessionId]
          : [current.trialSessionId];
      expect(
        updateTrialSessionMocked.mock.calls.map(
          ([args]) => args.trialSessionToUpdate.trialSessionId,
        ),
      ).toEqual(expectedIds);
      expect(
        updateTrialSessionMocked.mock.calls.every(
          ([args]) =>
            !args.trialSessionToUpdate.swingSession &&
            !args.trialSessionToUpdate.swingSessionId,
        ),
      ).toBe(true);
    },
  );
});
