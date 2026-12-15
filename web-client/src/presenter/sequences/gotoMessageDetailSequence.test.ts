import {
  CASE_STATUS_TYPES,
  PETITIONS_SECTION,
} from '../../../../shared/src/business/entities/EntityConstants';
import { CerebralTest } from 'cerebral/test';
import { MOCK_CASE } from '../../../../shared/src/test/mockCase';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { docketClerk1User } from '@shared/test/mockUsers';
import { gotoMessageDetailSequence } from '../sequences/gotoMessageDetailSequence';
import { presenter } from '../presenter-mock';

describe('gotoMessageDetailSequence', () => {
  const mockDocketNumber = '101-21';
  const mockDocumentId = 'eb610c66-34a2-46ef-94cc-8ba00f071e7d';
  const mockParentMessageId = '7c6211ff-11cf-41ce-a25c-6cedd10420c3';
  const mockPdfUrl = 'www.example.com';

  const mockDocketEntry = {
    createdAt: '2019-04-19T17:29:13.120Z',
    docketEntryId: mockDocumentId,
    documentTitle: 'Partial Administrative Record',
    documentType: 'Partial Administrative Record',
    eventCode: 'PARD',
    filingDate: '2019-04-19T17:29:13.120Z',
    isFileAttached: true,
    isOnDocketRecord: true,
    scenario: 'Standard',
    servedAt: '2019-06-19T17:29:13.120Z',
  };

  const mockMessage = {
    attachments: [{ ...mockDocketEntry, documentId: mockDocumentId }],
    caseStatus: CASE_STATUS_TYPES.generalDocket,
    caseTitle: 'Bill Burr',
    createdAt: '2019-03-01T21:40:46.415Z',
    docketNumber: '123-45',
    docketNumberWithSuffix: '123-45S',
    entityName: 'Message',
    from: 'Test Petitionsclerk2',
    fromSection: PETITIONS_SECTION,
    fromUserId: 'fe6eeadd-e4e8-4e56-9ddf-0ebe9516df6b',
    isRepliedTo: false,
    message: "How's it going?",
    messageId: '9ca37b65-9aac-4621-b5d7-e4a7c8a26a21',
    parentMessageId: '9ca37b65-9aac-4621-b5d7-e4a7c8a26a21',
    subject: 'Hey!',
    to: 'Test Petitionsclerk',
    toSection: PETITIONS_SECTION,
    toUserId: 'b427ca37-0df1-48ac-94bb-47aed073d6f7',
  };

  let cerebralTest;

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
    presenter.sequences = {
      gotoMessageDetailSequence,
    };
    cerebralTest = CerebralTest(presenter);

    applicationContext.getUseCases().getCaseInteractor.mockReturnValue({
      ...MOCK_CASE,
      archivedCorrespondences: [],
      docketEntries: [],
      docketNumber: mockDocketNumber,
    });

    applicationContext
      .getUseCases()
      .getCaseDocketEntriesInteractor.mockReturnValue({
        docketEntries: [mockDocketEntry],
        page: 0,
        pageSize: 1000,
        totalCount: 1,
      });

    applicationContext
      .getUseCases()
      .getMessageThreadInteractor.mockReturnValue([mockMessage]);

    applicationContext
      .getUseCases()
      .getDocumentDownloadUrlInteractor.mockReturnValue({ url: mockPdfUrl });

    //set token to take 'isLoggedIn' path
    cerebralTest.setState('token', 'a');
    cerebralTest.setState('user', docketClerk1User);
  });

  it('should set the message thread and the attachment to display', async () => {
    await cerebralTest.runSequence('gotoMessageDetailSequence', {
      docketNumber: mockDocketNumber,
      documentId: mockDocumentId,
      parentMessageId: mockParentMessageId,
    });

    expect(cerebralTest.getState()).toMatchObject({
      iframeSrc: mockPdfUrl,
      messageDetail: [mockMessage],
      messageViewerDocumentToDisplay: {
        documentId: mockDocumentId,
      },
      parentMessageId: mockParentMessageId,
    });
  });

  it.each(['ForwardMessageModal', 'ReplyToMessageModal'])(
    'should not show the %s left open on a previously viewed message (e.g. after browser back navigation)',
    async previousModal => {
      cerebralTest.setState('modal', {
        form: { parentMessageId: 'previous-message-id', subject: 'Previous' },
        showModal: previousModal,
      });

      await cerebralTest.runSequence('gotoMessageDetailSequence', {
        docketNumber: mockDocketNumber,
        parentMessageId: mockParentMessageId,
      });

      expect(cerebralTest.getState('modal.showModal')).toBeUndefined();
      expect(cerebralTest.getState('currentPage')).toEqual('MessageDetail');
    },
  );

  it('should not show the attachment of a previously viewed message when the next message has no attachments', async () => {
    await cerebralTest.runSequence('gotoMessageDetailSequence', {
      docketNumber: mockDocketNumber,
      parentMessageId: mockParentMessageId,
    });
    expect(cerebralTest.getState('iframeSrc')).toEqual(mockPdfUrl);

    applicationContext
      .getUseCases()
      .getMessageThreadInteractor.mockReturnValueOnce([
        { ...mockMessage, attachments: [] },
      ]);

    await cerebralTest.runSequence('gotoMessageDetailSequence', {
      docketNumber: mockDocketNumber,
      parentMessageId: 'a-message-with-no-attachments',
    });

    expect(cerebralTest.getState('messageViewerDocumentToDisplay')).toBeNull();
    expect(cerebralTest.getState('iframeSrc')).toBeUndefined();
  });
});
