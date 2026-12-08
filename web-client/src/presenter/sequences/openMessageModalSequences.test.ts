import { CerebralTest } from 'cerebral/test';
import { MOCK_CASE } from '@shared/test/mockCase';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { openCreateMessageModalSequence } from './openCreateMessageModalSequence';
import { openForwardMessageModalSequence } from './openForwardMessageModalSequence';
import { openReplyToMessageModalSequence } from './openReplyToMessageModalSequence';
import { presenter } from '../presenter-mock';

describe('open message modal sequences', () => {
  let cerebralTest;

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
    presenter.sequences = {
      openCreateMessageModalSequence,
      openForwardMessageModalSequence,
      openReplyToMessageModalSequence,
    };
    cerebralTest = CerebralTest(presenter);
  });

  it.each([
    ['openCreateMessageModalSequence', 'CreateMessageModal'],
    ['openForwardMessageModalSequence', 'ForwardMessageModal'],
    ['openReplyToMessageModalSequence', 'ReplyToMessageModal'],
  ])(
    '%s should not show state left by a modal the user left with browser back navigation',
    async (sequenceName, expectedModal) => {
      cerebralTest.setState('caseDetail', MOCK_CASE);
      cerebralTest.setState('judgesChambers', [
        { label: 'Colvin’s Chambers', section: 'colvinsChambers' },
      ]);
      cerebralTest.setState('messageDetail', [
        {
          attachments: [],
          createdAt: '2026-12-01T00:00:00.000Z',
          from: 'Test Petitionsclerk',
          fromSection: 'petitions',
          fromUserId: 'b427ca37-0df1-48ac-94bb-47aed073d6f7',
          parentMessageId: 'a-new-message-id',
          subject: 'New message',
        },
      ]);
      // Left over from a modal on a previous message
      cerebralTest.setState('validationErrors', {
        message: 'Enter a message',
        subject: 'Enter a subject',
      });
      cerebralTest.setState('showValidation', true);
      cerebralTest.setState('screenMetadata', { showAddDocumentForm: true });

      await cerebralTest.runSequence(sequenceName);

      expect(cerebralTest.getState('modal.showModal')).toEqual(expectedModal);
      expect(cerebralTest.getState('validationErrors')).toEqual({});
      expect(cerebralTest.getState('showValidation')).toEqual(false);
      expect(
        cerebralTest.getState('screenMetadata.showAddDocumentForm'),
      ).toBeUndefined();
    },
  );
});
