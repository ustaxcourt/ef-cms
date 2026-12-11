import { docketClerkAddsPaperFiledPendingDocketEntryAndSavesForLaterOperation } from './journey/docketClerkAddsPaperFiledPendingDocketEntryAndSavesForLater';
import { docketClerkAddsPaperFiledPendingDocketEntryAndServesOperation } from './journey/docketClerkAddsPaperFiledPendingDocketEntryAndServes';
import {
  createISODateAtStartOfDayEST,
  formatDateString,
  subtractISODates,
} from '../../shared/src/business/utilities/DateHandler';
import {
  docketClerkLoadsPendingReportOnChiefJudgeSelection,
  loginAsOperation,
  setupTest,
  uploadPetition,
  uploadProposedStipulatedDecision,
  verifySortedReceivedAtDateOfPendingItems,
  viewCaseDetail,
} from './helpers';
import { formattedCaseDetail as formattedCaseDetailComputed } from '../src/presenter/computeds/formattedCaseDetail';
import { performPetitionsClerkServesElectronicCaseToIrs } from './journey/petitionsClerkServesElectronicCaseToIrs';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';

describe('docket clerk interacts with pending items', () => {
  const formattedCaseDetail = withAppContextDecorator(
    formattedCaseDetailComputed,
  );
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it("keeps this case's pending items isolated and ordered through filing workflows", async () => {
    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const caseDetail = await uploadPetition(cerebralTest);

    expect(caseDetail.docketNumber).toBeDefined();
    cerebralTest.docketNumber = caseDetail.docketNumber;

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: caseDetail.docketNumber,
    });

    let formatted = runCompute(formattedCaseDetail, {
      state: cerebralTest.getState(),
    });

    await docketClerkLoadsPendingReportOnChiefJudgeSelection({
      cerebralTest,
    });

    let pendingItemsForCase = (
      cerebralTest.getState('pendingReports.pendingItems') || []
    ).filter(item => item.docketNumber === caseDetail.docketNumber);

    expect(formatted.pendingItemsDocketEntries).toHaveLength(0);
    expect(pendingItemsForCase).toHaveLength(0);

    await docketClerkAddsPaperFiledPendingDocketEntryAndSavesForLaterOperation(
      cerebralTest,
    );

    formatted = runCompute(formattedCaseDetail, {
      state: cerebralTest.getState(),
    });

    expect(formatted.pendingItemsDocketEntries).toHaveLength(0);
    await docketClerkLoadsPendingReportOnChiefJudgeSelection({
      cerebralTest,
    });

    pendingItemsForCase = (
      cerebralTest.getState('pendingReports.pendingItems') || []
    ).filter(item => item.docketNumber === caseDetail.docketNumber);
    expect(pendingItemsForCase).toHaveLength(0);

    await loginAsOperation(cerebralTest, 'irspractitioner@example.com');
    const yearBeforeCaseReceivedAt = subtractISODates(caseDetail.receivedAt, {
      years: 1,
    });

    await uploadProposedStipulatedDecision(cerebralTest, {
      receivedAt: yearBeforeCaseReceivedAt,
    });
    expect(cerebralTest.getState('validationErrors')).toEqual({});

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await viewCaseDetail({
      cerebralTest,
      docketNumber: caseDetail.docketNumber,
    });

    formatted = runCompute(formattedCaseDetail, {
      state: cerebralTest.getState(),
    });
    expect(formatted.pendingItemsDocketEntries).toHaveLength(1);

    await docketClerkLoadsPendingReportOnChiefJudgeSelection({
      cerebralTest,
    });
    pendingItemsForCase = (
      cerebralTest.getState('pendingReports.pendingItems') || []
    ).filter(item => item.docketNumber === caseDetail.docketNumber);

    expect(pendingItemsForCase).toHaveLength(1);
    expect(pendingItemsForCase[0].receivedAt).toEqual(
      createISODateAtStartOfDayEST(yearBeforeCaseReceivedAt),
    );

    await cerebralTest.runSequence(
      'changeTabAndSetViewerDocumentToDisplaySequence',
      {
        docketRecordTab: 'documentView',
        viewerDocumentToDisplay: {
          docketEntryId: formatted.pendingItemsDocketEntries[0].docketEntryId,
        },
      },
    );

    expect(
      cerebralTest.getState('currentViewMetadata.caseDetail.docketRecordTab'),
    ).toEqual('documentView');

    await docketClerkAddsPaperFiledPendingDocketEntryAndServesOperation(
      cerebralTest,
      'EVID',
    );
    await docketClerkLoadsPendingReportOnChiefJudgeSelection({
      cerebralTest,
    });

    const caseReceivedAtDate = cerebralTest.getState('caseDetail.receivedAt');
    const pendingEvidenceItem = (
      cerebralTest.getState('pendingReports.pendingItems') || []
    ).find(
      item =>
        item.docketNumber === caseDetail.docketNumber &&
        item.docketEntryId === cerebralTest.docketEntryId,
    );

    expect(pendingEvidenceItem).toBeDefined();

    const answerPendingReceivedAtFormatted = formatDateString(
      pendingEvidenceItem.receivedAt,
      'MMDDYYYY',
    );
    const caseReceivedAtFormatted = formatDateString(
      caseReceivedAtDate,
      'MMDDYYYY',
    );

    expect(answerPendingReceivedAtFormatted).not.toEqual(
      caseReceivedAtFormatted,
    );
    expect(answerPendingReceivedAtFormatted).toEqual('04/30/2001');

    await docketClerkAddsPaperFiledPendingDocketEntryAndServesOperation(
      cerebralTest,
      'MOTR',
    );
    await docketClerkLoadsPendingReportOnChiefJudgeSelection({
      cerebralTest,
    });

    const pendingItemsForCaseAfterMotr = (
      cerebralTest.getState('pendingReports.pendingItems') || []
    ).filter(item => item.docketNumber === caseDetail.docketNumber);
    expect(pendingItemsForCaseAfterMotr).toHaveLength(3);
    expect(
      pendingItemsForCaseAfterMotr.find(
        item => item.docketEntryId === cerebralTest.docketEntryId,
      ),
    ).toBeDefined();

    const sortedReceivedAtDates = verifySortedReceivedAtDateOfPendingItems(
      pendingItemsForCaseAfterMotr,
    );
    expect(sortedReceivedAtDates).toEqual(true);
  }, 600000);
});
