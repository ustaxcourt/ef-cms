import { createConsolidatedGroupOperation } from './journey/consolidation/createConsolidatedGroup';
import { docketClerkAddsDocketEntryForHearingExhibitsFromDraftOnLeadCaseOperation } from './journey/docketClerkAddsDocketEntryForHearingExhibitsFromDraftOnLeadCase';
import { docketClerkAddsDocketEntryForTrialExhibitOperation } from './journey/docketClerkAddsDocketEntryForTrialExhibit';
import { docketClerkUploadsACourtIssuedDocumentOperation } from './journey/docketClerkUploadsACourtIssuedDocument';
import { fakeFile, loginAsOperation, setupTest } from './helpers';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';

describe('Case Consolidation Coversheets Journey', () => {
  const cerebralTest = setupTest();

  const trialLocation = `Boise, Idaho, ${getCurrentDateTimeInMillis()}`;
  const overrides = {
    preferredTrialCity: trialLocation,
    trialLocation,
  };

  const getRecordByEventCode = async (docketNumber, eventCode) => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber,
    });

    const { docketEntries } = cerebralTest.getState('caseDetail');
    return docketEntries.find(
      docketEntry => docketEntry.eventCode === eventCode,
    );
  };

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('files hearing and trial exhibits for a test-owned consolidated group', async () => {
    await createConsolidatedGroupOperation(cerebralTest, overrides, 2);

    const firstMemberCaseDocketNumber =
      cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries[1];
    const secondMemberCaseDocketNumber =
      cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries[2];
    cerebralTest.docketNumber = cerebralTest.leadDocketNumber;

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkUploadsACourtIssuedDocumentOperation(
      cerebralTest,
      fakeFile,
    );
    await docketClerkAddsDocketEntryForHearingExhibitsFromDraftOnLeadCaseOperation(
      cerebralTest,
      {
        draftOrderIndex: 0,
        getDocketNumbersToUncheck: () => [secondMemberCaseDocketNumber],
        getLeadCaseDocketNumber: () => cerebralTest.leadDocketNumber,
      },
    );

    const leadCaseHERecord = await getRecordByEventCode(
      cerebralTest.leadDocketNumber,
      'HE',
    );
    expect(leadCaseHERecord).toBeDefined();

    const heRecordCase2 = await getRecordByEventCode(
      firstMemberCaseDocketNumber,
      'HE',
    );
    expect(heRecordCase2).not.toBeDefined();

    const heRecordCase3 = await getRecordByEventCode(
      secondMemberCaseDocketNumber,
      'HE',
    );
    expect(heRecordCase3).toBeDefined();
    expect(heRecordCase3.docketEntryId).toEqual(leadCaseHERecord.docketEntryId);

    cerebralTest.docketNumber = firstMemberCaseDocketNumber;
    cerebralTest.draftOrders = [];
    await docketClerkUploadsACourtIssuedDocumentOperation(
      cerebralTest,
      fakeFile,
    );
    await docketClerkAddsDocketEntryForTrialExhibitOperation(cerebralTest, {
      draftOrderIndex: 0,
    });

    const case2TERecord = await getRecordByEventCode(
      cerebralTest.case2DocketNumber,
      'TE',
    );
    expect(case2TERecord).toBeDefined();

    const teRecordLeadCase = await getRecordByEventCode(
      cerebralTest.leadDocketNumber,
      'TE',
    );
    expect(teRecordLeadCase).not.toBeDefined();

    const teRecordCase3 = await getRecordByEventCode(
      secondMemberCaseDocketNumber,
      'TE',
    );
    expect(teRecordCase3).not.toBeDefined();
  }, 600000);
});
