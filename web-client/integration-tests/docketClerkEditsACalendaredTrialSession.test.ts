/* eslint-disable jest/no-conditional-expect */
import {
  CASE_STATUS_TYPES,
  SYSTEM_GENERATED_DOCUMENT_TYPES,
} from '@shared/business/entities/EntityConstants';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';
import { formattedTrialSessionDetails as formattedTrialSessionDetailsComputed } from '@web-client/presenter/computeds/formattedTrialSessionDetails';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '@web-client/withAppContext';
import {
  loginAsOperation,
  setupTest,
  uploadPetition,
  waitForCondition,
  waitForLoadingComponentToHide,
  waitForModalsToHide,
} from './helpers';
import { docketClerkCreatesATrialSessionOperation } from './journey/docketClerkCreatesATrialSession';
import { petitionsClerkManuallyAddsCaseToTrialOperation } from './journey/petitionsClerkManuallyAddsCaseToTrial';

const formattedTrialSessionDetails = withAppContextDecorator(
  formattedTrialSessionDetailsComputed,
);

describe('Docket Clerk edits a calendared trial session', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const createCalendaredTrialSession = async (): Promise<void> => {
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesATrialSessionOperation(cerebralTest, {
      trialLocation: `Helena, Montana, ${getCurrentDateTimeInMillis()}`,
    });

    cerebralTest.casesReadyForTrial = [];

    for (let index = 0; index < 3; index++) {
      const caseDetail = await uploadPetition(
        cerebralTest,
        {},
        'petitioner1@example.com',
      );

      expect(caseDetail.docketNumber).toBeDefined();
      cerebralTest.casesReadyForTrial.push({
        docketNumber: caseDetail.docketNumber,
      });
      cerebralTest.docketNumber = caseDetail.docketNumber;

      await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
      await petitionsClerkManuallyAddsCaseToTrialOperation(cerebralTest);
    }

    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId: cerebralTest.trialSessionId,
    });

    for (const trialCase of cerebralTest.casesReadyForTrial) {
      await cerebralTest.runSequence('updateQcCompleteForTrialSequence', {
        docketNumber: trialCase.docketNumber,
        qcCompleteForTrial: true,
      });
    }

    await cerebralTest.runSequence('openSetCalendarModalSequence');
    await cerebralTest.runSequence('setTrialSessionCalendarSequence');
    await waitForLoadingComponentToHide({ cerebralTest, maxWait: 120000 });
    await waitForModalsToHide({ cerebralTest, maxWait: 120000 });
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'PrintPaperTrialNotices' ||
        (cerebralTest.getState('currentPage') === 'TrialSessionDetails' &&
          cerebralTest.getState('alertSuccess.message') ===
            'Eligible cases set for trial.'),
      maxWait: 30000,
    });

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
  };

  const updateTrialSession = async (
    field: string,
    value: unknown,
  ): Promise<void> => {
    await cerebralTest.runSequence('gotoEditTrialSessionSequence', {
      trialSessionId: cerebralTest.trialSessionId,
    });
    await cerebralTest.runSequence('updateTrialSessionFormDataSequence', {
      key: field,
      value,
    });
    await cerebralTest.runSequence('updateTrialSessionSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});

    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'TrialSessionDetails' &&
        cerebralTest.getState('alertSuccess.message') ===
          'Trial session updated.' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 60000,
    });
  };

  const closeLastCase = async (): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await cerebralTest.runSequence('openUpdateCaseModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'caseStatus',
      value: CASE_STATUS_TYPES.closed,
    });
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'associatedJudge',
      value: 'Chief Judge',
    });
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'associatedJudgeId',
      value: undefined,
    });
    await cerebralTest.runSequence('submitUpdateCaseModalSequence');

    expect(cerebralTest.getState('caseDetail.status')).toBe(
      CASE_STATUS_TYPES.closed,
    );
  };

  beforeEach(async () => {
    await createCalendaredTrialSession();
  });

  it('shows the created trial session in the trial session list', async () => {
    await cerebralTest.runSequence('gotoTrialSessionsSequence');

    expect(cerebralTest.getState('currentPage')).toBe('TrialSessions');

    const trialSessions = cerebralTest.getState(
      'trialSessionsPage.trialSessions',
    );
    expect(
      trialSessions.find(
        session =>
          session.trialSessionId === cerebralTest.lastCreatedTrialSessionId,
      ),
    ).toBeDefined();
  });

  it('shows all three cases on the scheduled trial session', async () => {
    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId: cerebralTest.trialSessionId,
    });

    expect(cerebralTest.getState('trialSession.caseOrder')).toHaveLength(3);
  });

  it('preserves all three cases after the docket clerk edits the trial session', async () => {
    await updateTrialSession('judge', {
      name: 'Gustafson',
      userId: 'dabbad05-18d0-43ec-bafb-654e83405416',
    });

    expect(cerebralTest.getState('currentPage')).toBe('TrialSessionDetails');
    expect(cerebralTest.getState('trialSession.caseOrder')).toHaveLength(3);
  });

  it('requires an alternate trial clerk name when Other is selected', async () => {
    await cerebralTest.runSequence('gotoEditTrialSessionSequence', {
      trialSessionId: cerebralTest.trialSessionId,
    });
    expect(cerebralTest.getState('currentPage')).toBe('EditTrialSession');

    await cerebralTest.runSequence('updateTrialSessionFormDataSequence', {
      key: 'trialClerkId',
      value: {
        name: 'Other',
        userId: 'Other',
      },
    });
    await cerebralTest.runSequence('updateTrialSessionSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({
      alternateTrialClerkName:
        'An alternate trial clerk name must be provided if "Other" is selected',
    });
  });

  it('sets the alternate trial clerk name', async () => {
    const alternateTrialClerkName = 'Incredible Hulk';
    await updateTrialSession(
      'alternateTrialClerkName',
      alternateTrialClerkName,
    );

    const formatted = runCompute(formattedTrialSessionDetails, {
      state: cerebralTest.getState(),
    });

    expect(formatted.formattedTrialClerk).toBe(alternateTrialClerkName);
  });

  it('unsets the alternate trial clerk name when a trial clerk is selected', async () => {
    const testClerkName = 'Test Clerk';
    await cerebralTest.runSequence('gotoEditTrialSessionSequence', {
      trialSessionId: cerebralTest.trialSessionId,
    });
    await cerebralTest.runSequence('updateTrialSessionFormDataSequence', {
      key: 'trialClerkId',
      value: {
        name: testClerkName,
        userId: 'dabbad05-18d0-43ec-bafb-654e83405415',
      },
    });
    await cerebralTest.runSequence('updateTrialSessionSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'TrialSessionDetails' &&
        cerebralTest.getState('alertSuccess.message') ===
          'Trial session updated.' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 60000,
    });

    const formatted = runCompute(formattedTrialSessionDetails, {
      state: cerebralTest.getState(),
    });

    expect(formatted.formattedTrialClerk).toBe(testClerkName);
    expect(
      cerebralTest.getState('trialSession.alternateTrialClerkName'),
    ).toBeUndefined();
  });

  it('generates a notice of change of trial judge for each open case', async () => {
    await closeLastCase();
    await updateTrialSession('judge', {
      name: 'Gustafson',
      userId: 'dabbad05-18d0-43ec-bafb-654e83405416',
    });

    for (const trialCase of cerebralTest.casesReadyForTrial) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: trialCase.docketNumber,
      });

      const { docketEntries, status } = cerebralTest.getState('caseDetail');
      const generatedNotice = docketEntries.find(
        entry =>
          entry.documentType ===
          SYSTEM_GENERATED_DOCUMENT_TYPES.noticeOfChangeOfTrialJudge
            .documentType,
      );

      if (status === CASE_STATUS_TYPES.closed) {
        expect(generatedNotice).toBeUndefined();
      } else {
        expect(generatedNotice).toBeDefined();
      }
    }
  });

  it('does not change the case status or associated judge when closing a case', async () => {
    await closeLastCase();
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });

    expect(cerebralTest.getState('currentPage')).toBe('CaseDetailInternal');
    expect(cerebralTest.getState('caseDetail.status')).toBe(
      CASE_STATUS_TYPES.closed,
    );
    expect(cerebralTest.getState('caseDetail.associatedJudge')).toBe('Cohen');
  });
});
