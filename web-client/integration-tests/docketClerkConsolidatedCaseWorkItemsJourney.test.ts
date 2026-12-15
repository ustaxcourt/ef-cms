import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { docketClerkAddsAnUnservableDocumentOperation } from './journey/docketClerkAddsAnUnservableDocument';
import { docketClerkAddsPaperFiledPendingDocketEntryAndSavesForLaterOperation } from './journey/docketClerkAddsPaperFiledPendingDocketEntryAndSavesForLater';
import { docketClerkAssignWorkItemToSelfOperation } from './journey/docketClerkAssignWorkItemToSelf';
import { docketClerkQCsDocketEntryOperation } from './journey/docketClerkQCsDocketEntry';
import { docketClerkUploadsACourtIssuedDocumentOperation } from './journey/docketClerkUploadsACourtIssuedDocument';
import { docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation } from './journey/docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSection';
import { docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation } from './journey/docketClerkVerifiesConsolidatedGroupInformationForDocumentQC';
import {
  fakeFile,
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
} from './helpers';
import { practitionerFilesDocumentForOwnedCaseOperation } from './journey/practitionerFilesDocumentForOwnedCase';

describe('Docket clerk consolidated case work item journey', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const createAndServeCase = async (
    petitionerEmail: string,
  ): Promise<string> => {
    const { docketNumber } = await uploadPetition(
      cerebralTest,
      {},
      petitionerEmail,
    );
    expect(docketNumber).toBeDefined();

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await cerebralTest.runSequence('gotoPetitionQcSequence', { docketNumber });
    await cerebralTest.runSequence('saveSavedCaseForLaterSequence');
    await cerebralTest.runSequence('openConfirmServeToIrsModalSequence');
    await cerebralTest.runSequence('serveCaseToIrsSequence');
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'WorkQueue' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 60000,
    });

    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('openAddPrivatePractitionerModalSequence');
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'practitionerSearch',
      value: 'PT1234',
    });
    await cerebralTest.runSequence('openAddPrivatePractitionerModalSequence');
    const contactId = cerebralTest.getState(
      'caseDetail.petitioners.0.contactId',
    );
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: `representingMap.${contactId}`,
      value: true,
    });
    await cerebralTest.runSequence(
      'associatePrivatePractitionerWithCaseSequence',
    );

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('openUpdateCaseModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'caseStatus',
      value: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    });
    await cerebralTest.runSequence('submitUpdateCaseModalSequence');
    expect(cerebralTest.getState('caseDetail.status')).toBe(
      CASE_STATUS_TYPES.generalDocketReadyForTrial,
    );
    await refreshElasticsearchIndex();

    return docketNumber;
  };

  it('shows consolidated work item indicators for lead and member cases', async () => {
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    const leadCaseDocketNumber = await createAndServeCase(
      'petitioner@example.com',
    );
    cerebralTest.leadDocketNumber = leadCaseDocketNumber;

    const consolidatedCaseDocketNumber = await createAndServeCase(
      'petitioner1@example.com',
    );
    cerebralTest.docketNumber = consolidatedCaseDocketNumber;

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: consolidatedCaseDocketNumber,
    });
    await cerebralTest.runSequence('openCleanModalSequence', {
      showModal: 'AddConsolidatedCaseModal',
    });
    cerebralTest.setState('modal.searchTerm', leadCaseDocketNumber);
    await cerebralTest.runSequence('submitCaseSearchForConsolidationSequence', {
      docketNumber: leadCaseDocketNumber,
    });
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('modal.caseDetail.docketNumber') ===
        leadCaseDocketNumber,
      maxWait: 30000,
    });
    cerebralTest.setState('modal.confirmSelection', true);
    await cerebralTest.runSequence('submitAddConsolidatedCaseSequence');
    expect(cerebralTest.getState('caseDetail.consolidatedCases')).toHaveLength(
      2,
    );
    await refreshElasticsearchIndex();

    await loginAsOperation(cerebralTest, 'privatePractitioner@example.com');
    await practitionerFilesDocumentForOwnedCaseOperation(
      cerebralTest,
      fakeFile,
      leadCaseDocketNumber,
    );
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    cerebralTest.docketNumber = leadCaseDocketNumber;

    await docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation(
      cerebralTest,
      { box: 'inbox', queue: 'section' },
    );
    await docketClerkAssignWorkItemToSelfOperation(
      cerebralTest,
      leadCaseDocketNumber,
    );
    await docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation(
      cerebralTest,
      { box: 'inbox', queue: 'my' },
    );
    await docketClerkQCsDocketEntryOperation(cerebralTest);
    await docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation(
      cerebralTest,
      { box: 'outbox', queue: 'my' },
    );
    await docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation(
      cerebralTest,
      { box: 'outbox', queue: 'section' },
    );

    await docketClerkUploadsACourtIssuedDocumentOperation(
      cerebralTest,
      fakeFile,
    );
    await docketClerkAddsAnUnservableDocumentOperation(cerebralTest);
    await docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation(
      cerebralTest,
      { box: 'outbox', queue: 'section' },
    );

    await loginAsOperation(cerebralTest, 'privatePractitioner@example.com');
    await practitionerFilesDocumentForOwnedCaseOperation(
      cerebralTest,
      fakeFile,
      consolidatedCaseDocketNumber,
    );
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    cerebralTest.docketNumber = consolidatedCaseDocketNumber;

    await docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation(
      cerebralTest,
      { box: 'inbox', queue: 'section' },
    );
    await docketClerkAssignWorkItemToSelfOperation(
      cerebralTest,
      consolidatedCaseDocketNumber,
    );
    await docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation(
      cerebralTest,
      { box: 'inbox', queue: 'my' },
    );
    await docketClerkQCsDocketEntryOperation(cerebralTest);
    await docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation(
      cerebralTest,
      { box: 'outbox', queue: 'my' },
    );
    await docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation(
      cerebralTest,
      { box: 'outbox', queue: 'section' },
    );

    await docketClerkAddsPaperFiledPendingDocketEntryAndSavesForLaterOperation(
      cerebralTest,
      leadCaseDocketNumber,
    );
    cerebralTest.docketNumber = leadCaseDocketNumber;
    await docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation(
      cerebralTest,
      { box: 'inProgress', queue: 'section' },
    );
    await docketClerkVerifiesConsolidatedGroupInformationForDocumentQCOperation(
      cerebralTest,
      { box: 'inProgress', queue: 'my' },
    );

    await docketClerkAddsPaperFiledPendingDocketEntryAndSavesForLaterOperation(
      cerebralTest,
      consolidatedCaseDocketNumber,
    );
    cerebralTest.docketNumber = consolidatedCaseDocketNumber;
    await docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation(
      cerebralTest,
      { box: 'inProgress', queue: 'section' },
    );
    await docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation(
      cerebralTest,
      { box: 'inProgress', queue: 'my' },
    );
  }, 300000);
});
