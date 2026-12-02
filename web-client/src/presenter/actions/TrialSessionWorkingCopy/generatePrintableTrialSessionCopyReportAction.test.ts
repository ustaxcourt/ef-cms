import { MOCK_CASE } from '../../../../../shared/src/test/mockCase';
import { MOCK_TRIAL_REGULAR } from '../../../../../shared/src/test/mockTrial';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { generatePrintableTrialSessionCopyReportAction } from './generatePrintableTrialSessionCopyReportAction';
import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { omit } from 'lodash';
import { presenter } from '../../presenter-mock';
import { runAction } from '@web-client/presenter/test.cerebral';

describe('generatePrintableTrialSessionCopyReportAction', () => {
  presenter.providers.applicationContext = applicationContext;
  const url = 'some URL';
  const trialStatusFilters = [
    { key: 'basisReached', label: 'Basis Reached' },
    { key: 'recall', label: 'Recall' },
    { key: 'probableSettlement', label: 'Probable Settlement' },
    { key: 'continued', label: 'Continued' },
    { key: 'probableTrial', label: 'Probable Trial' },
    { key: 'rule122', label: 'Rule 122' },
    { key: 'definiteTrial', label: 'Definite Trial' },
    { key: 'submittedCAV', label: 'Submitted/CAV' },
    { key: 'motionToDismiss', label: 'Motion' },
    { key: 'statusUnassigned', label: 'Unassigned' },
  ];
  const formattedCaseMock = {
    calendarNotes: (MOCK_CASE as { calendarNotes?: string }).calendarNotes,
    caseTitle: 'Case Notes Title',
    docketNumber: '678-90',
    docketNumberWithSuffix: 'L',
    filingPartiesCode: 'OTP',
    inConsolidatedGroup: (MOCK_CASE as { inConsolidatedGroup?: boolean })
      .inConsolidatedGroup,
    irsPractitioners: MOCK_CASE.irsPractitioners,
    isLeadCase: (MOCK_CASE as { isLeadCase?: boolean }).isLeadCase,
    notes: {
      docketNumber: '678-90',
      notes: 'this is a note added',
      userId: 'f0a1e52a-876f-4c03-853c-f66e407e5a1e',
    },
    privatePractitioners: MOCK_CASE.privatePractitioners,
    trialStatus: (MOCK_CASE as { trialStatus?: string }).trialStatus,
    userNotes: 'user notes',
  };
  beforeAll(() => {
    applicationContext
      .getUseCases()
      .generatePrintableTrialSessionCopyReportInteractor.mockReturnValue(url);
  });

  it('should get trial status from case metadata and return the printable trial session copy pdf URL', async () => {
    const result = await runAction(
      generatePrintableTrialSessionCopyReportAction,
      {
        modules: {
          presenter,
        },
        props: {
          formattedCases: [formattedCaseMock],
        },
        state: {
          formattedTrialSessionDetails: {
            estimatedEndDate: '12/12/12',
          },
          trialSessionWorkingCopy: {
            caseMetadata: formattedCaseMock,
            filters: {
              basisReached: true,
              continued: true,
              definiteTrial: true,
              dismissed: true,
              motionToDismiss: true,
              probableSettlement: true,
              probableTrial: true,
              recall: true,
              rule122: true,
              setForTrial: true,
              settled: true,
              showAll: true,
              statusUnassigned: true,
              submittedCAV: true,
            },
          },
          trialSessionWorkingCopyHelper: {
            trialStatusFilters,
          },
        },
      },
    );
    expect(result.output.pdfUrl).toEqual(url);
  });

  it('should get trial status from formattedCase and return the printable trial session copy pdf URL', async () => {
    const mockFormattedTrialSessionDetails = {
      estimatedEndDate: '2020-11-27T05:00:00.000Z',
      formattedChambersPhoneNumber: MOCK_TRIAL_REGULAR.chambersPhoneNumber,
      formattedCourtReporter: 'Test Court Reporter',
      formattedIrsCalendarAdministrator: 'Test Calendar Admin',
      formattedJudge: MOCK_TRIAL_REGULAR.judge!.name,
      formattedStartDateFull: '2020-11-27T05:00:00.000Z',
      formattedTerm: MOCK_TRIAL_REGULAR.term,
      formattedTrialClerk: 'Test Trial Clerk',
      sessionStatus: 'complete',
      startDate: '2020-11-27T05:00:00.000Z',
      trialLocation: MOCK_TRIAL_REGULAR.trialLocation,
    };

    const result = await runAction(
      generatePrintableTrialSessionCopyReportAction,
      {
        modules: {
          presenter,
        },
        props: {
          formattedCases: [formattedCaseMock],
        },
        state: {
          formattedTrialSessionDetails: mockFormattedTrialSessionDetails,
          trialSessionWorkingCopy: {
            caseMetadata: {},
            filters: {
              basisReached: true,
              continued: true,
              definiteTrial: true,
              dismissed: true,
              motionToDismiss: true,
              probableSettlement: true,
              probableTrial: true,
              recall: true,
              rule122: true,
              setForTrial: true,
              settled: true,
              showAll: true,
              statusUnassigned: true,
              submittedCAV: true,
            },
          },
          trialSessionWorkingCopyHelper: {
            trialStatusFilters,
          },
        },
      },
    );

    expect(
      applicationContext.getUseCases()
        .generatePrintableTrialSessionCopyReportInteractor.mock.calls[0][1]
        .formattedTrialSession,
    ).toEqual({
      ...omit(mockFormattedTrialSessionDetails, [
        'startDate',
        'estimatedEndDate',
      ]),
      endDateForAdditionalPageHeaders: 'Nov 27, 2020',
      formattedEstimatedEndDateFull: 'November 27, 2020',
      isReportingSession: false,
      startDateForAdditionalPageHeaders: 'Nov 27, 2020',
    });
    expect(result.output.pdfUrl).toEqual(url);
  });

  it('should filter out unselected and deprecated filters from the trial session working copy', async () => {
    const result = await runAction(
      generatePrintableTrialSessionCopyReportAction,
      {
        modules: {
          presenter,
        },
        props: {
          formattedCases: [formattedCaseMock],
        },
        state: {
          formattedTrialSessionDetails: {
            estimatedEndDate: '12/12/12',
          },
          trialSessionWorkingCopy: {
            caseMetadata: formattedCaseMock,
            filters: {
              basisReached: true,
              continued: false,
              definiteTrial: true,
              dismissed: false,
              motionToDismiss: true,
              probableSettlement: false,
              probableTrial: true,
              recall: false,
              rule122: true,
              setForTrial: false,
              settled: true,
              showAll: false,
              statusUnassigned: true,
              submittedCAV: false,
            },
          },
          trialSessionWorkingCopyHelper: {
            trialStatusFilters,
          },
        },
      },
    );
    const expectedFilters = [
      { key: 'basisReached', label: 'Basis Reached' },
      { key: 'probableTrial', label: 'Probable Trial' },
      { key: 'rule122', label: 'Rule 122' },
      { key: 'definiteTrial', label: 'Definite Trial' },
      { key: 'motionToDismiss', label: 'Motion' },
      { key: 'statusUnassigned', label: 'Unassigned' },
    ];
    expect(
      applicationContext.getUseCases()
        .generatePrintableTrialSessionCopyReportInteractor.mock.calls[0][1]
        .filters,
    ).toEqual(expectedFilters);
    expect(result.output.pdfUrl).toEqual(url);
  });

  it('should get trial status from formattedCase and return the printable trial session copy pdf URL 2', async () => {
    const mockFormattedTrialSessionDetails = {
      estimatedEndDate: '2020-11-27T05:00:00.000Z',
      formattedChambersPhoneNumber: MOCK_TRIAL_REGULAR.chambersPhoneNumber,
      formattedCourtReporter: 'Test Court Reporter',
      formattedIrsCalendarAdministrator: 'Test Calendar Admin',
      formattedJudge: MOCK_TRIAL_REGULAR.judge!.name,
      formattedStartDateFull: '2020-11-27T05:00:00.000Z',
      formattedTerm: MOCK_TRIAL_REGULAR.term,
      formattedTrialClerk: 'Test Trial Clerk',
      startDate: '2020-11-27T05:00:00.000Z',
      trialLocation: MOCK_TRIAL_REGULAR.trialLocation,
    };
    const result = await runAction(
      generatePrintableTrialSessionCopyReportAction,
      {
        modules: {
          presenter,
        },
        props: {
          formattedCases: [formattedCaseMock],
        },
        state: {
          formattedTrialSessionDetails: mockFormattedTrialSessionDetails,
          trialSessionWorkingCopy: {
            caseMetadata: {},
            filters: {},
          },
          trialSessionWorkingCopyHelper: {
            trialStatusFilters,
          },
        },
      },
    );
    expect(
      applicationContext.getUseCases()
        .generatePrintableTrialSessionCopyReportInteractor.mock.calls[0][1]
        .formattedTrialSession,
    ).toEqual({
      ...omit(mockFormattedTrialSessionDetails, [
        'startDate',
        'estimatedEndDate',
      ]),
      endDateForAdditionalPageHeaders: 'Nov 27, 2020',
      formattedEstimatedEndDateFull: 'November 27, 2020',
      isReportingSession: false,
      startDateForAdditionalPageHeaders: 'Nov 27, 2020',
    });
    expect(result.output.pdfUrl).toEqual(url);
  });

  describe('end date and Reporting sessions', () => {
    const runActionWithTrialSession = async (
      formattedTrialSessionDetails: Record<string, unknown>,
    ): Promise<RawTrialSession> => {
      await runAction(generatePrintableTrialSessionCopyReportAction, {
        modules: {
          presenter,
        },
        props: {
          formattedCases: [formattedCaseMock],
        },
        state: {
          formattedTrialSessionDetails,
          trialSessionWorkingCopy: {
            caseMetadata: {},
            filters: { showAll: true },
          },
          trialSessionWorkingCopyHelper: {
            trialStatusFilters,
          },
        },
      });

      return applicationContext.getUseCases()
        .generatePrintableTrialSessionCopyReportInteractor.mock.calls[0][1]
        .formattedTrialSession;
    };

    beforeEach(() => {
      applicationContext
        .getUseCases()
        .generatePrintableTrialSessionCopyReportInteractor.mockClear();
    });

    it('should send the formatted end dates for a session that is not a Reporting session', async () => {
      const formattedTrialSession = await runActionWithTrialSession({
        estimatedEndDate: '2026-05-22T04:00:00.000Z',
        isReportingSession: false,
        startDate: '2026-05-18T04:00:00.000Z',
      });

      expect(formattedTrialSession).toMatchObject({
        endDateForAdditionalPageHeaders: 'May 22, 2026',
        formattedEstimatedEndDateFull: 'May 22, 2026',
        isReportingSession: false,
        startDateForAdditionalPageHeaders: 'May 18, 2026',
      });
    });

    it('should send empty end dates and flag the session as Reporting so only the due date is printed', async () => {
      const formattedTrialSession = await runActionWithTrialSession({
        estimatedEndDate: '2026-05-18T04:00:00.000Z',
        isReportingSession: true,
        startDate: '2026-05-18T04:00:00.000Z',
      });

      expect(formattedTrialSession).toMatchObject({
        endDateForAdditionalPageHeaders: '',
        formattedEstimatedEndDateFull: '',
        isReportingSession: true,
        startDateForAdditionalPageHeaders: 'May 18, 2026',
      });
    });
  });
});
