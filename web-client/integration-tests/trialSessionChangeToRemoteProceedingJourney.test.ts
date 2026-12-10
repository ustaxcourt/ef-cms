jest.setTimeout(600000);

import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  COUNTRY_TYPES,
  PARTIES_CODES,
  SERVICE_INDICATOR_TYPES,
  SESSION_TYPES,
  SYSTEM_GENERATED_DOCUMENT_TYPES,
  TRIAL_SESSION_PROCEEDING_TYPES,
} from '@shared/business/entities/EntityConstants';
import { addToTrialSessionModalHelper as addToTrialSessionModalHelperComputed } from '../src/presenter/computeds/addToTrialSessionModalHelper';
import { docketClerkCreatesATrialSessionOperation } from './journey/docketClerkCreatesATrialSession';
import { docketClerkSetsCaseReadyForTrialOperation } from './journey/docketClerkSetsCaseReadyForTrial';
import { docketClerkUpdatesCaseStatusToOperation } from './journey/docketClerkUpdatesCaseStatusTo';
import { markAllCasesAsQCedOperation } from './journey/markAllCasesAsQCed';
import { petitionsClerkSetsATrialSessionsScheduleOperation } from './journey/petitionsClerkSetsATrialSessionsSchedule';
import { petitionsClerkSubmitsCaseToIrsOperation } from './journey/petitionsClerkSubmitsCaseToIrs';
import {
  createISODateString,
  formatDateString,
  FORMATS,
  getCurrentDateTimeInMillis,
} from '@shared/business/utilities/DateHandler';
import {
  loginAsOperation,
  setupTest,
  uploadPetition,
  waitForCondition,
  waitForExpectedItem,
  waitForExpectedItemToExist,
  waitForLoadingComponentToHide,
  waitForModalsToHide,
} from './helpers';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';

describe('Trial Session Eligible Cases Journey', () => {
  const cerebralTest = setupTest();
  const addToTrialSessionModalHelper = withAppContextDecorator(
    addToTrialSessionModalHelperComputed,
  );

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('changes the trial session to remote and verifies notices on open cases', async () => {
    const trialLocation = `Madison, Wisconsin, ${getCurrentDateTimeInMillis()}`;
    const currentYearPlusFive =
      Number(formatDateString(createISODateString(), FORMATS.YEAR)) + 5;
    const trialSessionOverrides = {
      maxCases: 4,
      preferredTrialCity: trialLocation,
      sessionType: SESSION_TYPES.small,
      trialLocation,
      trialYear: currentYearPlusFive.toString(),
    };
    const createdDocketNumbers: string[] = [];

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesATrialSessionOperation(
      cerebralTest,
      trialSessionOverrides,
    );
    const { trialSessionId } = cerebralTest;
    if (!trialSessionId) {
      throw new Error('Trial session creation did not return an ID');
    }

    const createAndServeCase = async (
      overrides: Record<string, unknown>,
      setReadyForTrial: boolean,
    ): Promise<void> => {
      await loginAsOperation(cerebralTest, 'petitioner@example.com');
      const caseDetail = await uploadPetition(cerebralTest, overrides);
      if (!caseDetail.docketNumber) {
        throw new Error('Petition upload did not return a docket number');
      }
      createdDocketNumbers.push(caseDetail.docketNumber);

      await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
      cerebralTest.docketNumber = caseDetail.docketNumber;
      await petitionsClerkSubmitsCaseToIrsOperation(cerebralTest);

      if (setReadyForTrial) {
        await loginAsOperation(cerebralTest, 'docketclerk@example.com');
        await docketClerkSetsCaseReadyForTrialOperation(cerebralTest);
      }
    };

    const caseOverrides = {
      ...trialSessionOverrides,
      caseType: CASE_TYPES_MAP.deficiency,
      contactPrimary: {
        address1: '734 Cowley Parkway',
        address2: 'Cum aut velit volupt',
        address3: 'Et sunt veritatis ei',
        city: 'Et id aut est velit',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'Mona Schultz',
        phone: '1 (884) 358-9729',
        postalCode: '77546',
        serviceIndicator: SERVICE_INDICATOR_TYPES.SI_PAPER,
        state: 'CT',
      },
      procedureType: 'Small',
    };

    await createAndServeCase(caseOverrides, true);
    await createAndServeCase(caseOverrides, true);
    await createAndServeCase(
      {
        ...trialSessionOverrides,
        caseType: CASE_TYPES_MAP.deficiency,
        procedureType: 'Small',
      },
      true,
    );
    await createAndServeCase(
      {
        ...trialSessionOverrides,
        caseType: CASE_TYPES_MAP.cdp,
        closedDate: getCurrentDateTimeInMillis(),
        procedureType: 'Small',
        status: CASE_STATUS_TYPES.closed,
      },
      false,
    );

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    for (const docketNumber of createdDocketNumbers) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber,
      });
      await cerebralTest.runSequence('openAddToTrialModalSequence');

      let modalHelper = await runCompute(addToTrialSessionModalHelper, {
        state: cerebralTest.getState(),
      });
      expect(modalHelper.showSessionNotSetAlert).toBe(false);

      await cerebralTest.runSequence('updateModalValueSequence', {
        key: 'showAllLocations',
        value: true,
      });
      modalHelper = await runCompute(addToTrialSessionModalHelper, {
        state: cerebralTest.getState(),
      });
      expect(modalHelper.trialSessionStatesSorted[0]).toBe('Remote');
      expect(modalHelper.trialSessionStatesSorted[1]).toBe('Alabama');

      await cerebralTest.runSequence('updateModalValueSequence', {
        key: 'trialSessionId',
        value: trialSessionId,
      });
      modalHelper = await runCompute(addToTrialSessionModalHelper, {
        state: cerebralTest.getState(),
      });
      expect(modalHelper.showSessionNotSetAlert).toBe(true);

      await cerebralTest.runSequence('addCaseToTrialSessionSequence');
      await waitForLoadingComponentToHide({ cerebralTest });
      await waitForModalsToHide({ cerebralTest });
      await waitForExpectedItem({
        cerebralTest,
        currentItem: 'alertSuccess.message',
        expectedItem: 'Case scheduled for trial.',
      });
      await waitForExpectedItem({
        cerebralTest,
        currentItem: 'caseDetail.trialSessionId',
        expectedItem: trialSessionId,
      });
      await waitForExpectedItemToExist({
        cerebralTest,
        currentItem: 'trialSessionJudge.userId',
      });
      expect(cerebralTest.getState('trialSessionJudge')).toMatchObject({
        name: expect.anything(),
        userId: expect.anything(),
      });
    }

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId,
    });
    const trialSessionWithCases = cerebralTest.getState('trialSession');
    expect(
      trialSessionWithCases.caseOrder.map(({ docketNumber }) => docketNumber),
    ).toEqual(expect.arrayContaining(createdDocketNumbers));
    await markAllCasesAsQCedOperation(cerebralTest, createdDocketNumbers);
    for (const docketNumber of createdDocketNumbers) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber,
      });
      expect(
        cerebralTest.getState('caseDetail.qcCompleteForTrial')?.[
          trialSessionId
        ],
      ).toBe(true);
    }

    await petitionsClerkSetsATrialSessionsScheduleOperation(cerebralTest);
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkUpdatesCaseStatusToOperation(
      cerebralTest,
      CASE_STATUS_TYPES.closed,
    );

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await cerebralTest.runSequence('gotoEditTrialSessionSequence', {
      trialSessionId,
    });
    const updatedTrialSession = cerebralTest.getState('trialSession');
    expect(updatedTrialSession.isCalendared).toBe(true);
    expect(
      updatedTrialSession.caseOrder.map(({ docketNumber }) => docketNumber),
    ).toEqual(expect.arrayContaining(createdDocketNumbers));

    for (const [key, value] of [
      ['proceedingType', TRIAL_SESSION_PROCEEDING_TYPES.remote],
      ['meetingId', '123456789'],
      ['password', '123456789'],
      ['joinPhoneNumber', '123456789'],
      ['chambersPhoneNumber', '123456789'],
    ]) {
      await cerebralTest.runSequence('updateTrialSessionFormDataSequence', {
        key,
        value,
      });
    }
    await cerebralTest.runSequence('updateTrialSessionSequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({});
    await waitForLoadingComponentToHide({ cerebralTest, maxWait: 60000 });
    await waitForCondition({
      booleanExpressionCondition: () =>
        ['PrintPaperTrialNotices', 'TrialSessionDetails'].includes(
          cerebralTest.getState('currentPage'),
        ) ||
        Boolean(
          cerebralTest.getState('alertError') ||
          cerebralTest.getState('alertSuccess'),
        ),
      maxWait: 30000,
    });
    expect({
      currentPage: cerebralTest.getState('currentPage'),
      alertError: cerebralTest.getState('alertError'),
      alertSuccess: cerebralTest.getState('alertSuccess'),
    }).toMatchObject({
      currentPage: 'PrintPaperTrialNotices',
    });

    const remoteProceedingEventCode =
      SYSTEM_GENERATED_DOCUMENT_TYPES.noticeOfChangeToRemoteProceeding
        .eventCode;
    for (const docketNumber of createdDocketNumbers.slice(0, 3)) {
      await waitForCondition({
        booleanExpressionCondition: async (): Promise<boolean> => {
          await cerebralTest.runSequence('gotoCaseDetailSequence', {
            docketNumber,
          });
          const caseDetail = cerebralTest.getState('caseDetail');
          return (
            caseDetail.docketNumber === docketNumber &&
            caseDetail.docketEntries.some(
              ({ eventCode }) => eventCode === remoteProceedingEventCode,
            )
          );
        },
        maxWait: 120000,
      });

      const caseDetail = cerebralTest.getState('caseDetail');
      const norpDocketEntry = caseDetail.docketEntries.find(
        ({ eventCode }) => eventCode === remoteProceedingEventCode,
      );
      expect(caseDetail.status).not.toBe(CASE_STATUS_TYPES.closed);
      expect(norpDocketEntry).toMatchObject({
        servedPartiesCode: PARTIES_CODES.BOTH,
      });
    }

    const closedDocketNumber = createdDocketNumbers[3];
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: closedDocketNumber,
    });
    const closedCaseDetail = cerebralTest.getState('caseDetail');
    expect(closedCaseDetail.status).toBe(CASE_STATUS_TYPES.closed);
    expect(
      closedCaseDetail.docketEntries.find(
        ({ eventCode }) => eventCode === remoteProceedingEventCode,
      ),
    ).toBeUndefined();
  }, 600000);
});
