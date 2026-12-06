import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import {
  fakeFile,
  getFormattedDocumentQCSectionInProgress,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
  waitForLoadingComponentToHide,
} from './helpers';
import { formattedCaseDetail } from '../src/presenter/computeds/formattedCaseDetail';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';

describe('Docket clerk multi-dockets court issued document journey', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const loginAsUser = async (email: string): Promise<void> => {
    await cerebralTest.runSequence('signOutSequence');
    await cerebralTest.runSequence('updateAuthenticationFormValueSequence', {
      email,
    });
    await cerebralTest.runSequence('updateAuthenticationFormValueSequence', {
      password: 'Testing1234$',
    });
    await cerebralTest.runSequence('submitLoginSequence');

    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('user.email') === email ||
        Boolean(cerebralTest.getState('alertError')),
      maxWait: 15000,
    });

    if (cerebralTest.getState('user.email') !== email) {
      throw new Error(
        `Unable to log into ${email}: ${JSON.stringify(
          cerebralTest.getState('alertError'),
        )}`,
      );
    }
  };

  const createAndServeCase = async (
    petitionerEmail: string,
  ): Promise<string> => {
    const { docketNumber } = await uploadPetition(
      cerebralTest,
      {},
      petitionerEmail,
    );
    if (!docketNumber) {
      throw new Error(`Unable to create a case for ${petitionerEmail}`);
    }

    await loginAsUser('petitionsclerk@example.com');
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

    return docketNumber;
  };

  const markCaseReadyForTrial = async (docketNumber: string): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('openUpdateCaseModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'caseStatus',
      value: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    });
    await cerebralTest.runSequence('submitUpdateCaseModalSequence');
    expect(cerebralTest.getState('caseDetail.status')).toEqual(
      CASE_STATUS_TYPES.generalDocketReadyForTrial,
    );
  };

  const createConsolidatedGroup = async (): Promise<void> => {
    cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries = [];
    cerebralTest.leadDocketNumber = await createAndServeCase(
      'petitioner@example.com',
    );
    cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.push(
      cerebralTest.leadDocketNumber,
    );

    const memberDocketNumber = await createAndServeCase(
      'petitioner1@example.com',
    );
    cerebralTest.docketNumber = memberDocketNumber;
    cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.push(
      memberDocketNumber,
    );

    await loginAsUser('docketclerk@example.com');
    await markCaseReadyForTrial(cerebralTest.leadDocketNumber);
    await markCaseReadyForTrial(memberDocketNumber);
    await refreshElasticsearchIndex();

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: memberDocketNumber,
    });
    await cerebralTest.runSequence('openCleanModalSequence', {
      showModal: 'AddConsolidatedCaseModal',
    });
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'searchTerm',
      value: cerebralTest.leadDocketNumber,
    });
    await cerebralTest.runSequence('submitCaseSearchForConsolidationSequence', {
      docketNumber: cerebralTest.leadDocketNumber,
    });

    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('modal.caseDetail.docketNumber') ===
        cerebralTest.leadDocketNumber,
      maxWait: 30000,
    });
    expect(cerebralTest.getState('modal.caseDetail.docketNumber')).toEqual(
      cerebralTest.leadDocketNumber,
    );
    cerebralTest.setState('modal.confirmSelection', true);
    await cerebralTest.runSequence('submitAddConsolidatedCaseSequence');
    expect(cerebralTest.getState('caseDetail.consolidatedCases')).toHaveLength(
      2,
    );
    await refreshElasticsearchIndex();
  };

  const uploadCourtIssuedDraft = async (): Promise<string> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.leadDocketNumber,
    });
    await cerebralTest.runSequence('gotoUploadCourtIssuedDocumentSequence');
    await cerebralTest.runSequence('uploadCourtIssuedDocumentSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({
      freeText: 'Enter a description',
      primaryDocumentFile: 'Upload a document',
    });

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'freeText',
      value: 'Some order content',
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'primaryDocumentFile',
      value: fakeFile,
    });
    await cerebralTest.runSequence('validateUploadCourtIssuedDocumentSequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({});
    await cerebralTest.runSequence('uploadCourtIssuedDocumentSequence');

    const caseDetailFormatted = runCompute(
      withAppContextDecorator(formattedCaseDetail),
      { state: cerebralTest.getState() },
    );
    const draftDocument = caseDetailFormatted.draftDocuments[0];
    if (!draftDocument?.docketEntryId) {
      throw new Error('Unable to find the newly uploaded court-issued draft');
    }

    return draftDocument.docketEntryId;
  };

  const addDraftToDocketRecord = async (
    docketEntryId: string,
  ): Promise<void> => {
    await cerebralTest.runSequence('gotoAddCourtIssuedDocketEntrySequence', {
      docketEntryId,
      docketNumber: cerebralTest.leadDocketNumber,
    });
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'eventCode',
        value: 'MISC',
      },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'documentType',
        value: 'Miscellaneous',
      },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'documentTitle',
        value: '[anything]',
      },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'scenario',
        value: 'Type A',
      },
    );
    await cerebralTest.runSequence('saveCourtIssuedDocketEntrySequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({});
  };

  const serveDraftOnAllConsolidatedCases = async (): Promise<void> => {
    const documentQCSectionInProcess =
      await getFormattedDocumentQCSectionInProgress(cerebralTest);
    const savedDocument = documentQCSectionInProcess.find(
      item => item.docketNumber === cerebralTest.leadDocketNumber,
    );
    if (!savedDocument?.docketEntry?.docketEntryId) {
      throw new Error('Unable to find the saved court-issued docket entry');
    }

    await cerebralTest.runSequence('gotoEditCourtIssuedDocketEntrySequence', {
      docketEntryId: savedDocument.docketEntry.docketEntryId,
      docketNumber: cerebralTest.leadDocketNumber,
    });
    expect(cerebralTest.getState('currentPage')).toBe('CourtIssuedDocketEntry');
    await cerebralTest.runSequence(
      'openConfirmInitiateCourtIssuedFilingServiceModalSequence',
    );
    expect(cerebralTest.getState('validationErrors')).toEqual({});
    expect(cerebralTest.getState('modal.showModal')).toBe(
      'ConfirmInitiateCourtIssuedFilingServiceModal',
    );
    expect(
      cerebralTest.getState('modal.form.consolidatedCaseAllCheckbox'),
    ).toBe(true);

    const selectedConsolidatedCases = cerebralTest.getState(
      'modal.form.consolidatedCasesToMultiDocketOn',
    );
    expect(
      selectedConsolidatedCases
        .filter(consolidatedCase => consolidatedCase.checked)
        .map(consolidatedCase => consolidatedCase.docketNumber),
    ).toEqual(
      expect.arrayContaining([
        ...cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.filter(
          docketNumber => docketNumber !== cerebralTest.leadDocketNumber,
        ),
      ]),
    );

    await cerebralTest.runSequence(
      'fileAndServeCourtIssuedDocumentFromDocketEntrySequence',
    );
    await waitForLoadingComponentToHide({ cerebralTest, maxWait: 120000 });

    for (const docketNumber of cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber,
      });
      await waitForCondition({
        booleanExpressionCondition: () => {
          const caseDetail = cerebralTest.getState('caseDetail');
          return (
            caseDetail.docketNumber === docketNumber &&
            caseDetail.docketEntries?.some(
              docketEntry =>
                docketEntry.docketEntryId ===
                  savedDocument.docketEntry.docketEntryId &&
                docketEntry.servedAt,
            )
          );
        },
        maxWait: 60000,
      });
      const servedDocketEntry = cerebralTest
        .getState('caseDetail.docketEntries')
        ?.find(
          docketEntry =>
            docketEntry.docketEntryId ===
            savedDocument.docketEntry.docketEntryId,
        );
      expect(servedDocketEntry?.servedAt).toBeDefined();
    }

    expect(cerebralTest.getState('validationErrors')).toEqual({});
  };

  it('Docket Clerk uploads a court issued document', async () => {
    await createConsolidatedGroup();
    const docketEntryId = await uploadCourtIssuedDraft();
    expect(docketEntryId).toBeDefined();
  }, 180000);

  it('Docket Clerk adds a docket entry and saves without serving', async () => {
    await createConsolidatedGroup();
    const docketEntryId = await uploadCourtIssuedDraft();

    await cerebralTest.runSequence('gotoAddCourtIssuedDocketEntrySequence', {
      docketEntryId,
      docketNumber: cerebralTest.leadDocketNumber,
    });
    expect(cerebralTest.getState('form.eventCode')).toBe('OF');
    expect(cerebralTest.getState('form.documentType')).toBe(
      'Order for Filing Fee',
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      { key: 'documentType', value: undefined },
    );

    await cerebralTest.runSequence('saveCourtIssuedDocketEntrySequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({
      date: 'Enter a date',
      documentType: 'Signature required for this document.',
    });

    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      { key: 'eventCode', value: 'MISC' },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      { key: 'documentType', value: 'Miscellaneous' },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      { key: 'documentTitle', value: '[anything]' },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      { key: 'scenario', value: 'Type A' },
    );
    await cerebralTest.runSequence('saveCourtIssuedDocketEntrySequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});
  }, 180000);

  describe('Court-issued document service', () => {
    beforeEach(async () => {
      await createConsolidatedGroup();
      const docketEntryId = await uploadCourtIssuedDraft();
      await addDraftToDocketRecord(docketEntryId);
      await refreshElasticsearchIndex();
    }, 180000);

    it('edits a docket entry in document QC and serves on all consolidated cases in the group', async () => {
      await serveDraftOnAllConsolidatedCases();
      const docketEntries = cerebralTest.getState('caseDetail.docketEntries');
      expect(
        docketEntries.some(
          docketEntry =>
            docketEntry.eventCode === 'MISC' && docketEntry.servedAt,
        ),
      ).toBe(true);
    }, 120000);

    it('serves the docket entry on a consolidated member case', async () => {
      await serveDraftOnAllConsolidatedCases();
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: cerebralTest.docketNumber,
      });
      await waitForCondition({
        booleanExpressionCondition: () => {
          const docketEntries =
            cerebralTest.getState('caseDetail.docketEntries') || [];
          return docketEntries.some(
            doc => doc.eventCode === 'MISC' && doc.servedAt,
          );
        },
        maxWait: 30000,
      });

      const docketEntries = cerebralTest.getState('caseDetail.docketEntries');
      const foundDocketEntry = docketEntries.find(
        doc => doc.eventCode === 'MISC',
      );
      expect(foundDocketEntry?.servedAt).toBeDefined();
      expect(cerebralTest.getState('caseDetail.docketNumber')).toBe(
        cerebralTest.docketNumber,
      );
    }, 180000);
  });
});
