import { CerebralTest } from 'cerebral/test';
import { MOCK_CASE } from '@shared/test/mockCase';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { openReplyToMessageModalSequence } from './openReplyToMessageModalSequence';
import { presenter } from '../presenter-mock';

describe('openReplyToMessageModalSequence', () => {
  let cerebralTest;

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
    presenter.sequences = { openReplyToMessageModalSequence };
    cerebralTest = CerebralTest(presenter);
  });

  it('should not show state left by a modal the user left with browser back navigation', async () => {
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
    cerebralTest.setState('validationErrors', {
      message: 'Enter a message',
      subject: 'Enter a subject',
    });
    cerebralTest.setState('showValidation', true);
    cerebralTest.setState('screenMetadata', { showAddDocumentForm: true });

    await cerebralTest.runSequence('openReplyToMessageModalSequence');

    expect(cerebralTest.getState('modal.showModal')).toEqual(
      'ReplyToMessageModal',
    );
    expect(cerebralTest.getState('validationErrors')).toEqual({});
    expect(cerebralTest.getState('showValidation')).toEqual(false);
    expect(
      cerebralTest.getState('screenMetadata.showAddDocumentForm'),
    ).toBeUndefined();
  });
});
