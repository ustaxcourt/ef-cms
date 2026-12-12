import { getTestJudgesChambers } from '@shared/test/mockJudgesChambers';
import { messageModalHelper as messageModalHelperComputed } from '../../src/presenter/computeds/messageModalHelper';
import { refreshElasticsearchIndex } from '../helpers';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../../src/withAppContext';

const messageModalHelper = withAppContextDecorator(messageModalHelperComputed);
const JUDGES_CHAMBERS = getTestJudgesChambers();

export const userSendsMessageOperation = async (
  cerebralTest,
  subject,
  judgesChambersSection?,
  judgeUserId?,
): Promise<void> => {
  const getHelper = () => {
    return runCompute(messageModalHelper, {
      state: cerebralTest.getState(),
    });
  };

  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  await cerebralTest.runSequence('openCreateMessageModalSequence');

  await cerebralTest.runSequence('updateSectionInCreateMessageModalSequence', {
    key: 'toSection',
    value:
      judgesChambersSection || JUDGES_CHAMBERS.COLVINS_CHAMBERS_SECTION.section,
  });

  await cerebralTest.runSequence('updateModalFormValueSequence', {
    key: 'toUserId',
    value: judgeUserId || 'dabbad00-18d0-43ec-bafb-654e83405416', //judgeColvin
  });

  const messageDocument = getHelper().documents[0];
  cerebralTest.testMessageDocumentId = messageDocument.docketEntryId;

  await cerebralTest.runSequence('updateMessageModalAttachmentsSequence', {
    action: 'add',
    documentId: messageDocument.docketEntryId,
  });

  expect(cerebralTest.getState('modal.form.subject')).toEqual(
    messageDocument.documentTitle || messageDocument.documentType,
  );

  await cerebralTest.runSequence('updateModalFormValueSequence', {
    key: 'subject',
    value: subject,
  });

  await cerebralTest.runSequence('updateModalFormValueSequence', {
    key: 'message',
    value: "don't forget to be awesome",
  });

  await cerebralTest.runSequence('createMessageSequence');

  expect(cerebralTest.getState('validationErrors')).toEqual({});

  await refreshElasticsearchIndex();
};

export const userSendsMessage = (
  cerebralTest,
  subject,
  judgesChambersSection?,
  judgeUserId?,
) =>
  it('internal user sends message to judgeColvin', async () => {
    await userSendsMessageOperation(
      cerebralTest,
      subject,
      judgesChambersSection,
      judgeUserId,
    );
  });
