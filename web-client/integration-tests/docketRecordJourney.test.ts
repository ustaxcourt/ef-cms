import { FORMATS } from '@shared/business/utilities/DateHandler';
import {
  DOCUMENT_SERVED_MESSAGES,
  PAYMENT_STATUS,
  SERVICE_INDICATOR_TYPES,
} from '../../shared/src/business/entities/EntityConstants';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import {
  contactPrimaryFromState,
  createCourtIssuedDocketEntry,
  fakeFile,
  getFormattedDocketEntriesForTest,
  loginAsOperation,
  setupTest,
  uploadPetition,
  waitForCondition,
  waitForLoadingComponentToHide,
  waitForModalsToHide,
} from './helpers';
import { docketClerkAddsDocketEntryFromOrderOperation } from './journey/docketClerkAddsDocketEntryFromOrder';
import { docketClerkAddsDocketEntryWithoutFileOperation } from './journey/docketClerkAddsDocketEntryWithoutFile';
import { docketClerkAddsTrackedDocketEntryOperation } from './journey/docketClerkAddsTrackedDocketEntry';
import { docketClerkCreatesAnOrderOperation } from './journey/docketClerkCreatesAnOrder';
import { docketClerkEditsServiceIndicatorForPetitionerOperation } from './journey/docketClerkEditsServiceIndicatorForPetitioner';
import { docketClerkFilesRQTBeforePetitionIsServedOperation } from './journey/docketClerkFilesRQTBeforePetitionIsServed';
import { docketClerkServesDocumentOperation } from './journey/docketClerkServesDocument';
import { docketClerkSignsOrderOperation } from './journey/docketClerkSignsOrder';
import { docketClerkUploadsACourtIssuedDocumentOperation } from './journey/docketClerkUploadsACourtIssuedDocument';
import { docketClerkViewsDraftOrderOperation } from './journey/docketClerkViewsDraftOrder';
import { petitionerFilesADocumentForCaseOperation } from './journey/petitionerFilesADocumentForCase';
import { petitionsClerkCreatesNewCaseOperation } from './journey/petitionsClerkCreatesNewCase';
import { petitionsClerkServesPetitionFromDocumentViewOperation } from './journey/petitionsClerkServesPetitionFromDocumentView';
import { petitionsClerkSubmitsCaseToIrsOperation } from './journey/petitionsClerkSubmitsCaseToIrs';

describe('Docket Clerk Verifies Docket Record Display', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const createPaperCase = async (shouldServe = false): Promise<string> => {
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkCreatesNewCaseOperation(cerebralTest, { shouldServe });

    const { docketNumber } = cerebralTest;
    if (!docketNumber) {
      throw new Error('Unable to create a paper-filed case');
    }

    return docketNumber;
  };

  const serveCaseToIrs = async (): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await cerebralTest.runSequence('serveCaseToIrsSequence');
    await waitForLoadingComponentToHide({ cerebralTest });
    await waitForModalsToHide({ cerebralTest, maxWait: 120000 });
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'PrintPaperPetitionReceipt',
      maxWait: 60000,
    });
  };

  const createPaperFiledDocketEntry = async (): Promise<string> => {
    const { docketNumber } = await uploadPetition(
      cerebralTest,
      {},
      'petitioner1@example.com',
    );
    if (!docketNumber) {
      throw new Error('Unable to create a case for the paper filing test');
    }

    cerebralTest.docketNumber = docketNumber;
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

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('gotoAddPaperFilingSequence', {
      docketNumber,
    });
    await cerebralTest.runSequence(
      'formatAndUpdateDateFromDatePickerSequence',
      {
        key: 'receivedAt',
        toFormat: FORMATS.ISO,
        value: '1/2/2018',
      },
    );
    await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
      key: 'primaryDocumentFile',
      value: fakeFile,
    });
    await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
      key: 'primaryDocumentFileSize',
      value: 100,
    });
    await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
      key: 'eventCode',
      value: 'A',
    });

    const contactPrimary = contactPrimaryFromState(cerebralTest);
    await cerebralTest.runSequence(
      'updateFileDocumentWizardFormValueSequence',
      {
        key: `filersMap.${contactPrimary.contactId}`,
        value: true,
      },
    );
    await cerebralTest.runSequence('submitPaperFilingSequence', {
      isSavingForLater: true,
    });
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'CaseDetailInternal' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 30000,
    });

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const entry = formattedDocketEntriesOnDocketRecord.find(
      docketEntry => docketEntry.eventCode === 'A',
    );
    if (!entry?.docketEntryId) {
      throw new Error('Unable to find the newly filed paper docket entry');
    }

    return entry.docketEntryId;
  };

  const createElectronicCase = async (
    overrides: { corporateDisclosureFileId?: string } = {},
  ): Promise<string> => {
    const caseDetail = await uploadPetition(
      cerebralTest,
      overrides,
      'petitioner1@example.com',
    );
    if (!caseDetail.docketNumber) {
      throw new Error('Unable to create an electronic case');
    }

    cerebralTest.docketNumber = caseDetail.docketNumber;
    return caseDetail.docketNumber;
  };

  it('verifies docket entries exist for petition for an unserved case', async () => {
    await createPaperCase();

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);

    expect(formattedDocketEntriesOnDocketRecord).toMatchObject([
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'P',
        showNotServed: true,
        showServed: false,
      },
    ]);
  });

  it('verifies docket entries for a served paper case', async () => {
    await createPaperCase();
    await petitionsClerkSubmitsCaseToIrsOperation(cerebralTest);

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);

    expect(formattedDocketEntriesOnDocketRecord).toMatchObject([
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'P',
        showNotServed: false,
        showServed: true,
      },
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'APW',
        showNotServed: false,
        showServed: true,
      },
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'DISC',
        showNotServed: false,
        showServed: true,
      },
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'RQT',
        showNotServed: false,
        showServed: true,
      },
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'FEE',
        showNotServed: false,
        showServed: false,
      },
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'NOTR',
        showNotServed: false,
        showServed: true,
      },
    ]);
  });

  it('does not create initial filing docket entries before serving the petition', async () => {
    await createPaperCase();
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkFilesRQTBeforePetitionIsServedOperation(
      cerebralTest,
      fakeFile,
    );

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);

    expect(formattedDocketEntriesOnDocketRecord[4]).toBeUndefined();
  });

  it('serves an unserved paper petition', async () => {
    await createPaperCase();
    await serveCaseToIrs();
    expect(cerebralTest.getState('currentPage')).toBe(
      'PrintPaperPetitionReceipt',
    );
  });

  it('creates initial filing docket entries after serving a paper petition', async () => {
    await createPaperCase();
    await petitionsClerkSubmitsCaseToIrsOperation(cerebralTest);
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkFilesRQTBeforePetitionIsServedOperation(
      cerebralTest,
      fakeFile,
    );

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const requestForPlaceOfTrial = formattedDocketEntriesOnDocketRecord
      .filter(entry => entry.eventCode === 'RQT')
      .pop();

    expect(requestForPlaceOfTrial).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'RQT',
      showNotServed: true,
      showServed: false,
    });
  });

  it('updates the fee payment status and adds a minute entry to the docket record', async () => {
    await createPaperCase();
    await petitionsClerkSubmitsCaseToIrsOperation(cerebralTest);
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await cerebralTest.runSequence('gotoEditCaseDetailsSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'petitionPaymentStatus',
      value: PAYMENT_STATUS.PAID,
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'petitionPaymentMethod',
      value: 'check',
    });
    await cerebralTest.runSequence(
      'formatAndUpdateDateFromDatePickerSequence',
      {
        key: 'petitionPaymentDate',
        toFormat: FORMATS.ISO,
        value: '12/24/2018',
      },
    );
    await cerebralTest.runSequence('updateCaseDetailsSequence');
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'CaseDetailInternal' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 30000,
    });

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const feeEntry = formattedDocketEntriesOnDocketRecord.find(
      entry => entry.eventCode === 'FEE',
    );

    expect(feeEntry).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'FEE',
    });
  });

  it('does not serve an unservable court-issued document', async () => {
    await createPaperCase();
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    cerebralTest.draftOrders = [];
    await docketClerkUploadsACourtIssuedDocumentOperation(
      cerebralTest,
      fakeFile,
    );
    const uploadedDocument = cerebralTest.draftOrders[0];

    await createCourtIssuedDocketEntry({
      cerebralTest,
      docketEntryId: uploadedDocument.docketEntryId,
      docketNumber: cerebralTest.docketNumber,
      documentType: 'Hearing before',
      eventCode: 'HEAR',
      filingDate: {
        day: '1',
        month: '1',
        year: '2020',
      },
      trialLocation: 'Birmingham, AL',
    });

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const docketEntry = formattedDocketEntriesOnDocketRecord.find(
      entry => entry.docketEntryId === uploadedDocument.docketEntryId,
    );

    expect(docketEntry).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'HEAR',
      servedAtFormatted: '',
      showNotServed: false,
      showServed: false,
      trialLocation: 'Birmingham, AL',
    });
  });

  it('shows a newly added draft order as not served on the docket record', async () => {
    await createPaperCase();
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    cerebralTest.draftOrders = [];
    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentTitle: 'Order to do something',
      eventCode: 'O',
      expectedDocumentType: 'Order',
    });
    await docketClerkViewsDraftOrderOperation(cerebralTest);
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOperation(cerebralTest, 0);

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const orderEntry = formattedDocketEntriesOnDocketRecord.find(
      entry => entry.documentTitle === 'Order to do something',
    );

    expect(orderEntry?.index).toBeUndefined();
    expect(orderEntry).toMatchObject({
      createdAtFormatted: '',
      eventCode: 'O',
      servedAtFormatted: '',
      showNotServed: true,
    });
  });

  it('shows a served draft order on the docket record', async () => {
    await createPaperCase();
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    cerebralTest.draftOrders = [];
    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentTitle: 'Order to do something else',
      eventCode: 'O',
      expectedDocumentType: 'Order',
    });
    await docketClerkViewsDraftOrderOperation(cerebralTest);
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOperation(cerebralTest, 0);
    await docketClerkServesDocumentOperation(cerebralTest);

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);

    expect(formattedDocketEntriesOnDocketRecord).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          createdAtFormatted: expect.anything(),
          eventCode: 'O',
          servedAtFormatted: expect.anything(),
          showNotServed: false,
        }),
      ]),
    );
  });

  it('shows a paper document filed for later as not served', async () => {
    await createPaperFiledDocketEntry();

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const entry = formattedDocketEntriesOnDocketRecord.find(
      docketEntry => docketEntry.eventCode === 'A',
    );

    expect(entry?.index).toBeUndefined();
    expect(entry).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'A',
      showNotServed: true,
    });
  }, 120000);

  it('shows a served paper filing as served on the docket record', async () => {
    const docketEntryId = await createPaperFiledDocketEntry();

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await cerebralTest.runSequence('gotoEditPaperFilingSequence', {
      docketEntryId,
      docketNumber: cerebralTest.docketNumber,
    });
    expect(cerebralTest.getState('currentPage')).toBe('PaperFiling');
    await cerebralTest.runSequence('openConfirmPaperServiceModalSequence');
    await cerebralTest.runSequence('submitPaperFilingSequence');

    await waitForCondition({
      booleanExpressionCondition: () =>
        !cerebralTest.getState('progressIndicator.waitingForResponse') &&
        cerebralTest.getState('alertSuccess.message') ===
          DOCUMENT_SERVED_MESSAGES.GENERIC &&
        ['CaseDetailInternal', 'PrintPaperService'].includes(
          cerebralTest.getState('currentPage'),
        ),
      maxWait: 20000,
    });

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const servedEntry = formattedDocketEntriesOnDocketRecord.find(
      entry => entry.docketEntryId === docketEntryId,
    );

    expect(servedEntry).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'A',
      showNotServed: false,
      showServed: true,
    });
  }, 60000);

  it('shows the initial docket entries for an electronically filed petition', async () => {
    await createElectronicCase({
      corporateDisclosureFileId: '2da6d239-555a-40e8-af81-1949c8270cd7',
    });

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);

    expect(formattedDocketEntriesOnDocketRecord).toMatchObject([
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'P',
        showNotServed: true,
        showServed: false,
      },
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'RQT',
      },
      {
        createdAtFormatted: expect.anything(),
        eventCode: 'DISC',
        showNotServed: true,
        showServed: false,
      },
    ]);
  });

  it('shows an administrative record filed without a file as not served', async () => {
    await createElectronicCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkServesPetitionFromDocumentViewOperation(cerebralTest);
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    const today = applicationContext.getUtilities().formatNow(FORMATS.MMDDYYYY);
    const [todayMonth, todayDay, todayYear] = today.split('/');

    await docketClerkAddsDocketEntryWithoutFileOperation(cerebralTest, {
      receivedAtDay: Number(todayDay),
      receivedAtMonth: Number(todayMonth),
      receivedAtYear: Number(todayYear),
    });

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const entryWithoutFile = formattedDocketEntriesOnDocketRecord.find(
      entry => entry.eventCode === 'ADMR',
    );

    expect(entryWithoutFile?.index).toBeUndefined();
    expect(entryWithoutFile).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'ADMR',
      isInProgress: true,
      showNotServed: true,
      showServed: false,
    });
  });

  it('shows an electronically filed document as served after the petition is served', async () => {
    await createElectronicCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkSubmitsCaseToIrsOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'petitioner1@example.com');
    await petitionerFilesADocumentForCaseOperation(cerebralTest, fakeFile);
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest
          .getState('caseDetail.docketEntries')
          ?.some(
            docketEntry =>
              docketEntry.eventCode === 'CIVP' && docketEntry.servedAt,
          ),
      maxWait: 30000,
    });

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);

    expect(formattedDocketEntriesOnDocketRecord).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          createdAtFormatted: expect.anything(),
          eventCode: 'CIVP',
          showNotServed: false,
          showServed: true,
        }),
      ]),
    );
  });

  it('shows a tracked paper-filed docket entry as pending', async () => {
    await createElectronicCase();
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkAddsTrackedDocketEntryOperation(cerebralTest, fakeFile);

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const entry = formattedDocketEntriesOnDocketRecord.find(
      docketEntry => docketEntry.eventCode === 'APPL',
    );

    expect(entry).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'APPL',
      pending: true,
    });
  });

  it('shows a tracked docket entry as pending for a petitioner with paper service', async () => {
    await createElectronicCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkServesPetitionFromDocumentViewOperation(cerebralTest);
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkEditsServiceIndicatorForPetitionerOperation(
      cerebralTest,
      SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
    );
    await docketClerkAddsTrackedDocketEntryOperation(
      cerebralTest,
      fakeFile,
      true,
    );

    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const entry = formattedDocketEntriesOnDocketRecord.find(
      docketEntry => docketEntry.eventCode === 'APPL',
    );

    expect(entry).toMatchObject({
      createdAtFormatted: expect.anything(),
      eventCode: 'APPL',
      pending: true,
    });
  });
});
