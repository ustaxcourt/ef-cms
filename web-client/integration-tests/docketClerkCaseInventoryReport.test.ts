import {
  CASE_INVENTORY_PAGE_SIZE,
  CASE_STATUS_TYPES,
  CLOSED_CASE_STATUSES,
} from '@shared/business/entities/EntityConstants';
import { caseInventoryReportHelper as caseInventoryReportHelperComputed } from '../src/presenter/computeds/caseInventoryReportHelper';
import { docketClerkCreatesATrialSessionOperation } from './journey/docketClerkCreatesATrialSession';
import { getDbReader } from '@web-api/persistence/postgres/database';
import { loginAsOperation, setupTest, uploadPetition } from './helpers';
import { petitionsClerkSetsATrialSessionsScheduleOperation } from './journey/petitionsClerkSetsATrialSessionsSchedule';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';

describe('case inventory report journey', () => {
  const cerebralTest = setupTest();
  const caseInventoryReportHelper = withAppContextDecorator(
    caseInventoryReportHelperComputed,
  );

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const getReportPageContainingDocket = async (
    docketNumber: string,
    status: string,
    associatedJudge: string,
  ): Promise<string[]> => {
    const recordsBeforeDocket = await getDbReader(async reader => {
      const targetCase = await reader
        .selectFrom('dwCase')
        .select('sortableDocketNumber')
        .where('docketNumber', '=', docketNumber)
        .executeTakeFirstOrThrow();

      let query = reader
        .selectFrom('dwCase')
        .where('status', 'not in', CLOSED_CASE_STATUSES);
      if (associatedJudge) {
        query = query.where('associatedJudge', 'like', `%${associatedJudge}`);
      }
      if (status) {
        query = query.where('status', '=', status);
      }

      const result = await query
        .where('sortableDocketNumber', '<', targetCase.sortableDocketNumber)
        .select(({ fn }) => fn.count<string>('docketNumber').as('recordCount'))
        .executeTakeFirstOrThrow();
      return Number(result.recordCount);
    });

    await cerebralTest.runSequence('getCaseInventoryReportSequence', {
      key: 'status',
      selectedPage: 0,
      value: status,
    });
    await cerebralTest.runSequence('getCaseInventoryReportSequence', {
      key: 'associatedJudge',
      selectedPage: 0,
      value: associatedJudge,
    });

    const selectedPage = Math.floor(
      recordsBeforeDocket / CASE_INVENTORY_PAGE_SIZE,
    );
    await cerebralTest.runSequence('getCaseInventoryReportSequence', {
      key: null,
      selectedPage,
      value: null,
    });

    return cerebralTest
      .getState('caseInventoryReportData.foundCasesForCurrentPage')
      .map(caseRecord => caseRecord.docketNumber);
  };

  it('reports test-created cases without relying on shared totals', async () => {
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesATrialSessionOperation(cerebralTest, {
      judge: {
        name: 'Judge Colvin',
        userId: 'dabbad00-18d0-43ec-bafb-654e83405416',
      },
      trialLocation: `Indianapolis, Indiana, ${getCurrentDateTimeInMillis()}`,
    });
    await cerebralTest.runSequence('gotoTrialSessionsSequence');
    const trialSessions = cerebralTest.getState(
      'trialSessionsPage.trialSessions',
    );
    expect(
      trialSessions.some(
        session =>
          session.trialSessionId === cerebralTest.lastCreatedTrialSessionId,
      ),
    ).toBe(true);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkSetsATrialSessionsScheduleOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const firstCase = await uploadPetition(cerebralTest);
    const secondCase = await uploadPetition(cerebralTest);
    if (!firstCase.docketNumber || !secondCase.docketNumber) {
      throw new Error('Petition upload did not return docket numbers');
    }

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: firstCase.docketNumber,
    });
    await cerebralTest.runSequence('openAddToTrialModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'trialSessionId',
      value: cerebralTest.trialSessionId,
    });
    await cerebralTest.runSequence('addCaseToTrialSessionSequence');

    await cerebralTest.runSequence('openCaseInventoryReportModalSequence');
    const helper = runCompute(caseInventoryReportHelper, {
      state: cerebralTest.getState(),
    });
    expect(helper.judges).not.toContain('legacyJudge');
    await cerebralTest.runSequence('updateScreenMetadataSequence', {
      key: 'status',
      value: CASE_STATUS_TYPES.new,
    });
    await cerebralTest.runSequence('submitCaseInventoryReportModalSequence');

    const calendaredDockets = await getReportPageContainingDocket(
      firstCase.docketNumber,
      CASE_STATUS_TYPES.calendared,
      'Colvin',
    );
    expect(calendaredDockets).toContain(firstCase.docketNumber);

    const newDockets = await getReportPageContainingDocket(
      secondCase.docketNumber,
      CASE_STATUS_TYPES.new,
      '',
    );
    expect(newDockets).toContain(secondCase.docketNumber);

    await cerebralTest.runSequence('gotoPrintableCaseInventoryReportSequence');
    expect(cerebralTest.getState('currentPage')).toBe(
      'PrintableCaseInventoryReport',
    );
  }, 180000);
});
