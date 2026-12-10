import {
  COUNTRY_TYPES,
  DOCUMENT_PROCESSING_STATUS_OPTIONS,
  PARTY_TYPES,
} from '@shared/business/entities/EntityConstants';
import {
  assignWorkItems,
  getCaseMessagesForCase,
  getFormattedDocumentQCMyInbox,
  getFormattedDocumentQCMyOutbox,
  getFormattedDocumentQCSectionInbox,
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadExternalDecisionDocument,
  uploadExternalRatificationDocument,
  uploadPetition,
  waitForExpectedItem,
  waitForPage,
  waitForCondition,
} from './helpers';

describe('Create a work item', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('creates a case and completes QC for its external documents', async () => {
    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const caseDetail = await uploadPetition(cerebralTest, {
      contactSecondary: {
        address1: '734 Cowley Parkway',
        city: 'Somewhere',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'Secondary Person',
        phone: '+1 (884) 358-9729',
        postalCode: '77546',
        state: 'CT',
      },
      partyType: PARTY_TYPES.petitionerSpouse,
    });
    if (!caseDetail.docketNumber) {
      throw new Error('Petition upload did not return a docket number');
    }
    cerebralTest.docketNumber = caseDetail.docketNumber;

    await cerebralTest.runSequence('gotoFileDocumentSequence', {
      docketNumber: caseDetail.docketNumber,
    });

    await uploadExternalDecisionDocument(cerebralTest);
    await uploadExternalDecisionDocument(cerebralTest);
    await uploadExternalRatificationDocument(cerebralTest);
    await uploadExternalRatificationDocument(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await waitForCondition({
      booleanExpressionCondition: async () => {
        await refreshElasticsearchIndex();
        const sectionInbox =
          await getFormattedDocumentQCSectionInbox(cerebralTest);
        return (
          sectionInbox.filter(
            workItem => workItem.docketNumber === caseDetail.docketNumber,
          ).length === 4
        );
      },
      maxWait: 120000,
    });

    const sectionInbox = await getFormattedDocumentQCSectionInbox(cerebralTest);
    const ownSectionWorkItems = sectionInbox.filter(
      workItem => workItem.docketNumber === caseDetail.docketNumber,
    );
    expect(ownSectionWorkItems).toHaveLength(4);
    const sectionDecisionWorkItem = ownSectionWorkItems.find(
      workItem =>
        workItem.docketEntry.documentTitle ===
        'Agreed Computation for Entry of Decision',
    );
    if (!sectionDecisionWorkItem) {
      throw new Error('Decision work item was not available for assignment');
    }
    expect(sectionDecisionWorkItem).toMatchObject({
      docketEntry: {
        documentTitle: 'Agreed Computation for Entry of Decision',
        userId: '7805d1ab-18d0-43ec-bafb-654e83405416',
      },
    });

    await assignWorkItems(cerebralTest, 'docketclerk', ownSectionWorkItems);
    await waitForCondition({
      booleanExpressionCondition: async () => {
        await refreshElasticsearchIndex();
        const myInbox = await getFormattedDocumentQCMyInbox(cerebralTest);
        return (
          myInbox.filter(
            workItem => workItem.docketNumber === caseDetail.docketNumber,
          ).length === 4
        );
      },
      maxWait: 30000,
    });

    const myInbox = await getFormattedDocumentQCMyInbox(cerebralTest);
    const ownMyInboxItems = myInbox.filter(
      workItem => workItem.docketNumber === caseDetail.docketNumber,
    );
    expect(ownMyInboxItems).toHaveLength(4);
    const decisionWorkItem = ownMyInboxItems.find(
      workItem =>
        workItem.docketEntry.documentTitle ===
        'Agreed Computation for Entry of Decision',
    );
    if (!decisionWorkItem) {
      throw new Error('Assigned decision work item was not available for QC');
    }
    expect(decisionWorkItem).toMatchObject({
      docketEntry: {
        documentTitle: 'Agreed Computation for Entry of Decision',
        userId: '7805d1ab-18d0-43ec-bafb-654e83405416',
      },
    });

    await cerebralTest.runSequence('gotoDocketEntryQcSequence', {
      docketEntryId: decisionWorkItem.docketEntry.docketEntryId,
      docketNumber: caseDetail.docketNumber,
    });

    await waitForPage({
      cerebralTest,
      expectedPage: 'DocketEntryQc',
    });
    await waitForExpectedItem({
      cerebralTest,
      currentItem: 'docketEntryId',
      expectedItem: decisionWorkItem.docketEntry.docketEntryId,
    });

    await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
      key: 'eventCode',
      value: 'A',
    });

    await cerebralTest.runSequence('completeDocketEntryQCSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});
    expect(cerebralTest.getState('modal.showModal')).toEqual(
      'PaperServiceConfirmModal',
    );

    await cerebralTest.runSequence('navigateToPrintPaperServiceSequence');
    expect(cerebralTest.getState('pdfPreviewUrl')).toBeDefined();

    await waitForCondition({
      booleanExpressionCondition: async () => {
        await refreshElasticsearchIndex();
        const documentQCMyInbox =
          await getFormattedDocumentQCMyInbox(cerebralTest);
        const documentQCSectionInbox =
          await getFormattedDocumentQCSectionInbox(cerebralTest);
        await cerebralTest.runSequence('gotoCaseDetailSequence', {
          docketNumber: caseDetail.docketNumber,
        });
        const noticeDocketEntry = cerebralTest
          .getState('caseDetail.docketEntries')
          .find(doc => doc.documentType === 'Notice of Docket Change');
        return (
          !documentQCMyInbox.some(
            workItem => workItem.workItemId === decisionWorkItem.workItemId,
          ) &&
          !documentQCSectionInbox.some(
            workItem => workItem.workItemId === decisionWorkItem.workItemId,
          ) &&
          Boolean(
            noticeDocketEntry?.servedAt &&
            noticeDocketEntry.processingStatus ===
              DOCUMENT_PROCESSING_STATUS_OPTIONS.COMPLETE,
          )
        );
      },
      maxWait: 120000,
    });

    const noticeDocketEntry = cerebralTest
      .getState('caseDetail.docketEntries')
      .find(doc => doc.documentType === 'Notice of Docket Change');

    expect(noticeDocketEntry).toBeTruthy();
    expect(noticeDocketEntry.servedAt).toBeDefined();
    expect(noticeDocketEntry.processingStatus).toEqual(
      DOCUMENT_PROCESSING_STATUS_OPTIONS.COMPLETE,
    );

    {
      await waitForCondition({
        booleanExpressionCondition: async () => {
          await refreshElasticsearchIndex();
          const sectionInbox =
            await getFormattedDocumentQCSectionInbox(cerebralTest);
          return sectionInbox.some(
            workItem =>
              workItem.docketNumber === caseDetail.docketNumber &&
              workItem.docketEntry.documentTitle ===
                'Agreed Computation for Entry of Decision',
          );
        },
        maxWait: 30000,
      });
      const documentQCSectionInbox =
        await getFormattedDocumentQCSectionInbox(cerebralTest);
      const decisionWorkItem = documentQCSectionInbox.find(
        workItem =>
          workItem.docketNumber === caseDetail.docketNumber &&
          workItem.docketEntry.documentTitle ===
            'Agreed Computation for Entry of Decision',
      );
      if (!decisionWorkItem) {
        throw new Error('Second decision work item was not available for QC');
      }

      expect(decisionWorkItem).toMatchObject({
        docketEntry: {
          documentTitle: 'Agreed Computation for Entry of Decision',
          userId: '7805d1ab-18d0-43ec-bafb-654e83405416',
        },
      });

      await cerebralTest.runSequence('gotoDocketEntryQcSequence', {
        docketEntryId: decisionWorkItem.docketEntry.docketEntryId,
        docketNumber: caseDetail.docketNumber,
      });

      expect(cerebralTest.getState('currentPage')).toEqual('DocketEntryQc');

      await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
        key: 'eventCode',
        value: 'A',
      });

      cerebralTest.setState('modal.showModal', '');

      await cerebralTest.runSequence('openCompleteAndSendMessageModalSequence');

      expect(cerebralTest.getState('validationErrors')).toEqual({});

      expect(cerebralTest.getState('modal.showModal')).toEqual(
        'CreateMessageModalDialog',
      );

      expect(cerebralTest.getState('modal.form.subject')).toEqual('Answer');

      await cerebralTest.runSequence(
        'completeDocketEntryQCAndSendMessageSequence',
      );

      let errors = cerebralTest.getState('validationErrors');

      expect(errors).toEqual({
        message: 'Enter a message',
        toSection: 'Select a section',
        toUserId: 'Select a recipient',
      });

      const messageBody = 'This is a message in a bottle';

      await cerebralTest.runSequence('updateModalFormValueSequence', {
        key: 'message',
        value: messageBody,
      });

      await cerebralTest.runSequence('updateModalFormValueSequence', {
        key: 'toSection',
        value: 'petitions',
      });

      await cerebralTest.runSequence('updateModalFormValueSequence', {
        key: 'toUserId',
        value: '7805d1ab-18d0-43ec-bafb-654e83405416',
      });

      await cerebralTest.runSequence(
        'completeDocketEntryQCAndSendMessageSequence',
      );

      await waitForCondition({
        booleanExpressionCondition: async () => {
          await refreshElasticsearchIndex();
          const outbox = await getFormattedDocumentQCMyOutbox(cerebralTest);
          return outbox.some(
            item =>
              item.docketNumber === caseDetail.docketNumber &&
              item.docketEntry.documentTitle === 'Answer',
          );
        },
        maxWait: 120000,
      });

      errors = cerebralTest.getState('validationErrors');

      expect(cerebralTest.getState('modal.form')).toBeDefined();

      expect(errors).toEqual({});

      expect(cerebralTest.getState('alertSuccess')).toMatchObject({
        message: 'Answer QC completed and message sent.',
      });

      expect(cerebralTest.getState('currentPage')).toBe('WorkQueue');

      const myOutbox = (
        await getFormattedDocumentQCMyOutbox(cerebralTest)
      ).filter(item => item.docketNumber === caseDetail.docketNumber);
      const qcDocumentTitleMyOutbox = myOutbox.find(
        item => item.docketEntry.documentTitle === 'Answer',
      )?.docketEntry.documentTitle;

      expect(qcDocumentTitleMyOutbox).toBe('Answer');

      const formattedCaseMessages = getCaseMessagesForCase(cerebralTest);
      const qcDocumentMessage =
        formattedCaseMessages.inProgressMessages[0].message;

      expect(qcDocumentMessage).toBe(messageBody);

      expect(cerebralTest.getState('modal.showModal')).toEqual(
        'PaperServiceConfirmModal',
      );

      await cerebralTest.runSequence('navigateToPrintPaperServiceSequence');
      expect(cerebralTest.getState('pdfPreviewUrl')).toBeDefined();
    }

    {
      await waitForCondition({
        booleanExpressionCondition: async () => {
          await refreshElasticsearchIndex();
          const sectionInbox =
            await getFormattedDocumentQCSectionInbox(cerebralTest);
          return sectionInbox.some(
            workItem =>
              workItem.docketNumber === caseDetail.docketNumber &&
              workItem.docketEntry.documentTitle ===
                'Ratification of do the test',
          );
        },
        maxWait: 30000,
      });
      const documentQCSectionInbox =
        await getFormattedDocumentQCSectionInbox(cerebralTest);
      const ratificationWorkItem = documentQCSectionInbox.find(
        workItem =>
          workItem.docketNumber === caseDetail.docketNumber &&
          workItem.docketEntry.documentTitle === 'Ratification of do the test',
      );
      if (!ratificationWorkItem) {
        throw new Error('Ratification work item was not available for QC');
      }

      expect(ratificationWorkItem).toMatchObject({
        docketEntry: {
          documentTitle: 'Ratification of do the test',
          userId: '7805d1ab-18d0-43ec-bafb-654e83405416',
        },
      });

      await cerebralTest.runSequence('gotoDocketEntryQcSequence', {
        docketEntryId: ratificationWorkItem.docketEntry.docketEntryId,
        docketNumber: caseDetail.docketNumber,
      });

      expect(cerebralTest.getState('currentPage')).toEqual('DocketEntryQc');

      await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
        key: 'freeText',
        value: 'break the test',
      });

      cerebralTest.setState('modal.showModal', '');

      await cerebralTest.runSequence('openCompleteAndSendMessageModalSequence');

      expect(cerebralTest.getState('validationErrors')).toEqual({});

      expect(cerebralTest.getState('modal.showModal')).toEqual(
        'CreateMessageModalDialog',
      );

      const updatedDocumentTitle = 'Ratification of break the test';

      expect(cerebralTest.getState('modal.form.subject')).toEqual(
        updatedDocumentTitle,
      );

      const messageBody = 'This is a message in a bottle';

      await cerebralTest.runSequence('updateModalFormValueSequence', {
        key: 'message',
        value: messageBody,
      });

      await cerebralTest.runSequence('updateModalFormValueSequence', {
        key: 'toSection',
        value: 'petitions',
      });

      await cerebralTest.runSequence('updateModalFormValueSequence', {
        key: 'toUserId',
        value: '7805d1ab-18d0-43ec-bafb-654e83405416',
      });

      await cerebralTest.runSequence(
        'completeDocketEntryQCAndSendMessageSequence',
      );
      expect(cerebralTest.getState('currentPage')).toBe('WorkQueue');

      await waitForCondition({
        booleanExpressionCondition: async () => {
          await refreshElasticsearchIndex();
          const outbox = await getFormattedDocumentQCMyOutbox(cerebralTest);
          const updatedDocumentWasSent = outbox.some(
            item =>
              item.docketNumber === caseDetail.docketNumber &&
              item.docketEntry.documentTitle === updatedDocumentTitle,
          );
          await cerebralTest.runSequence('gotoCaseDetailSequence', {
            docketNumber: caseDetail.docketNumber,
          });
          const docketEntries = cerebralTest.getState(
            'caseDetail.docketEntries',
          );
          const ratificationDocketEntry = docketEntries.find(
            docketEntry =>
              docketEntry.docketEntryId ===
              ratificationWorkItem.docketEntry.docketEntryId,
          );
          const noticeDocketEntry = ratificationDocketEntry
            ? docketEntries.find(
                docketEntry =>
                  docketEntry.documentTitle ===
                  `Notice of Docket Change for Docket Entry No. ${ratificationDocketEntry.index}`,
              )
            : undefined;
          return (
            updatedDocumentWasSent &&
            Boolean(
              noticeDocketEntry?.servedAt &&
              noticeDocketEntry.processingStatus ===
                DOCUMENT_PROCESSING_STATUS_OPTIONS.COMPLETE,
            )
          );
        },
        maxWait: 120000,
      });

      expect(cerebralTest.getState('validationErrors')).toEqual({});

      expect(cerebralTest.getState('alertSuccess')).toMatchObject({
        message: `${updatedDocumentTitle} QC completed and message sent.`,
      });

      const myOutbox = (
        await getFormattedDocumentQCMyOutbox(cerebralTest)
      ).filter(item => item.docketNumber === caseDetail.docketNumber);
      const qcDocumentTitleMyOutbox = myOutbox.find(
        item => item.docketEntry.documentTitle === updatedDocumentTitle,
      )?.docketEntry.documentTitle;

      expect(qcDocumentTitleMyOutbox).toBe(updatedDocumentTitle);

      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: cerebralTest.docketNumber,
      });

      const docketEntries = cerebralTest.getState('caseDetail.docketEntries');

      const ratificationDocketEntry = docketEntries.find(
        d => d.docketEntryId === ratificationWorkItem.docketEntry.docketEntryId,
      );
      if (!ratificationDocketEntry) {
        throw new Error('Updated ratification docket entry was not found');
      }

      const noticeDocketEntry = docketEntries.find(
        doc =>
          doc.documentTitle ===
          `Notice of Docket Change for Docket Entry No. ${ratificationDocketEntry.index}`,
      );

      expect(noticeDocketEntry).toBeTruthy();
      expect(noticeDocketEntry.servedAt).toBeDefined();
      expect(noticeDocketEntry.processingStatus).toEqual(
        DOCUMENT_PROCESSING_STATUS_OPTIONS.COMPLETE,
      );
    }

    {
      await waitForCondition({
        booleanExpressionCondition: async () => {
          await refreshElasticsearchIndex();
          const sectionInbox =
            await getFormattedDocumentQCSectionInbox(cerebralTest);
          return sectionInbox.some(
            workItem =>
              workItem.docketNumber === caseDetail.docketNumber &&
              workItem.docketEntry.documentTitle ===
                'Ratification of do the test',
          );
        },
        maxWait: 30000,
      });
      const documentQCSectionInbox =
        await getFormattedDocumentQCSectionInbox(cerebralTest);
      const ratificationWorkItem = documentQCSectionInbox.find(
        workItem =>
          workItem.docketNumber === caseDetail.docketNumber &&
          workItem.docketEntry.documentTitle === 'Ratification of do the test',
      );
      if (!ratificationWorkItem) {
        throw new Error(
          'Remaining ratification work item was not available for QC',
        );
      }

      expect(ratificationWorkItem).toMatchObject({
        docketEntry: {
          documentTitle: 'Ratification of do the test',
          userId: '7805d1ab-18d0-43ec-bafb-654e83405416',
        },
      });

      await cerebralTest.runSequence('gotoDocketEntryQcSequence', {
        docketEntryId: ratificationWorkItem.docketEntry.docketEntryId,
        docketNumber: caseDetail.docketNumber,
      });

      expect(cerebralTest.getState('currentPage')).toEqual('DocketEntryQc');

      await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
        key: 'freeText',
        value: '',
      });

      await cerebralTest.runSequence('completeDocketEntryQCSequence');
      expect(cerebralTest.getState('validationErrors')).toEqual({
        freeText: 'Provide an answer',
      });

      await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
        key: 'freeText',
        value: 'striking realism, neutrality, dynamics and clarity',
      });

      await cerebralTest.runSequence('completeDocketEntryQCSequence');
      expect(cerebralTest.getState('currentPage')).toBe('WorkQueue');

      expect(cerebralTest.getState('validationErrors')).toEqual({});

      const updatedDocumentTitle =
        'Ratification of striking realism, neutrality, dynamics and clarity';

      await waitForCondition({
        booleanExpressionCondition: async () => {
          await refreshElasticsearchIndex();
          const outbox = await getFormattedDocumentQCMyOutbox(cerebralTest);
          const documentWasCompleted = outbox.some(
            item =>
              item.docketNumber === caseDetail.docketNumber &&
              item.docketEntry.documentTitle === updatedDocumentTitle,
          );
          await cerebralTest.runSequence('gotoCaseDetailSequence', {
            docketNumber: caseDetail.docketNumber,
          });
          const docketEntries = cerebralTest.getState(
            'caseDetail.docketEntries',
          );
          const ratificationDocketEntry = docketEntries.find(
            docketEntry =>
              docketEntry.docketEntryId ===
              ratificationWorkItem.docketEntry.docketEntryId,
          );
          const noticeDocketEntry = ratificationDocketEntry
            ? docketEntries.find(
                docketEntry =>
                  docketEntry.documentTitle ===
                  `Notice of Docket Change for Docket Entry No. ${ratificationDocketEntry.index}`,
              )
            : undefined;
          return (
            documentWasCompleted &&
            Boolean(
              noticeDocketEntry?.servedAt &&
              noticeDocketEntry.processingStatus ===
                DOCUMENT_PROCESSING_STATUS_OPTIONS.COMPLETE,
            )
          );
        },
        maxWait: 120000,
      });

      expect(cerebralTest.getState('alertSuccess')).toMatchObject({
        message: `${updatedDocumentTitle} has been completed.`,
      });

      const myOutbox = (
        await getFormattedDocumentQCMyOutbox(cerebralTest)
      ).filter(item => item.docketNumber === caseDetail.docketNumber);
      const qcDocumentTitleMyOutbox = myOutbox.find(
        item => item.docketEntry.documentTitle === updatedDocumentTitle,
      )?.docketEntry.documentTitle;

      expect(qcDocumentTitleMyOutbox).toBe(updatedDocumentTitle);

      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: cerebralTest.docketNumber,
      });

      const docketEntries = cerebralTest.getState('caseDetail.docketEntries');

      const ratificationDocketEntry = docketEntries.find(
        d => d.docketEntryId === ratificationWorkItem.docketEntry.docketEntryId,
      );
      if (!ratificationDocketEntry) {
        throw new Error('Completed ratification docket entry was not found');
      }

      const noticeDocketEntry = docketEntries.find(
        doc =>
          doc.documentTitle ===
          `Notice of Docket Change for Docket Entry No. ${ratificationDocketEntry.index}`,
      );

      expect(noticeDocketEntry).toBeTruthy();
      expect(noticeDocketEntry.servedAt).toBeDefined();
      expect(noticeDocketEntry.processingStatus).toEqual(
        DOCUMENT_PROCESSING_STATUS_OPTIONS.COMPLETE,
      );
    }
  }, 600000);
});
