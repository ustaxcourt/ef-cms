import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';
import { formattedMessages as formattedMessagesComputed } from '../src/presenter/computeds/formattedMessages';
import { getTestJudgesChambers } from '@shared/test/mockJudgesChambers';
import {
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
  waitForLoadingComponentToHide,
  waitForModalsToHide,
} from './helpers';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';
import { createNewMessageOnCaseOperation } from './journey/createNewMessageOnCase';
import { docketClerkCreatesATrialSessionOperation } from './journey/docketClerkCreatesATrialSession';
import { petitionsClerkManuallyAddsCaseToTrialOperation } from './journey/petitionsClerkManuallyAddsCaseToTrial';
import { userSendsMessageOperation } from './journey/userSendsMessage';

describe('messages table journey', () => {
  const cerebralTest = setupTest();
  const messageSubjectForJudge = `Check your recent messages! ${getCurrentDateTimeInMillis()}`;
  const JUDGES_CHAMBERS = getTestJudgesChambers();
  const judgeCohenUserId = 'dabbad04-18d0-43ec-bafb-654e83405416';
  const formattedMessages = withAppContextDecorator(formattedMessagesComputed);

  beforeAll(() => {
    jest.spyOn(
      cerebralTest.applicationContext.getUseCases(),
      'createMessageInteractor',
    );
  });

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('shows trial information across sent, inbox, completed, and judge messages', async () => {
    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesATrialSessionOperation(cerebralTest, {
      trialDay: '27',
      trialLocation: 'Houston, Texas',
      trialMonth: '11',
      trialYear: '2049',
    });

    const { docketNumber } = await uploadPetition(
      cerebralTest,
      {},
      'petitioner1@example.com',
    );
    expect(docketNumber).toBeDefined();
    cerebralTest.docketNumber = docketNumber;
    cerebralTest.casesReadyForTrial = [{ docketNumber }];

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkManuallyAddsCaseToTrialOperation(cerebralTest);

    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId: cerebralTest.trialSessionId,
    });
    await cerebralTest.runSequence('updateQcCompleteForTrialSequence', {
      docketNumber,
      qcCompleteForTrial: true,
    });
    await cerebralTest.runSequence('openSetCalendarModalSequence');
    await cerebralTest.runSequence('setTrialSessionCalendarSequence');
    await waitForLoadingComponentToHide({ cerebralTest, maxWait: 120000 });
    await waitForModalsToHide({ cerebralTest, maxWait: 120000 });
    await waitForCondition({
      booleanExpressionCondition: () =>
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 30000,
    });
    await refreshElasticsearchIndex();

    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('caseDetail.status') ===
        CASE_STATUS_TYPES.calendared,
      maxWait: 30000,
    });
    const caseDetail = cerebralTest.getState('caseDetail');
    const expectedMessageResult = {
      caseStatus: CASE_STATUS_TYPES.calendared,
      docketNumber,
      trialDate: caseDetail.trialDate,
      trialLocation: caseDetail.trialLocation,
    };
    expect(expectedMessageResult.trialLocation).toBe('Houston, Texas');

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await createNewMessageOnCaseOperation(cerebralTest, { docketNumber });

    await cerebralTest.runSequence('gotoMessagesSequence', {
      box: 'outbox',
      queue: 'section',
    });
    let messages = cerebralTest.getState('messages');
    let foundMessage = messages.find(
      message =>
        message.docketNumber === docketNumber &&
        message.messageId === cerebralTest.lastCreatedMessage.messageId,
    );
    expect(foundMessage).toMatchObject(expectedMessageResult);

    await cerebralTest.runSequence('gotoMessagesSequence', {
      box: 'outbox',
      queue: 'my',
    });
    messages = cerebralTest.getState('messages');
    foundMessage = messages.find(
      message =>
        message.docketNumber === docketNumber &&
        message.messageId === cerebralTest.lastCreatedMessage.messageId,
    );
    expect(foundMessage).toMatchObject(expectedMessageResult);

    const { messageId } = cerebralTest.lastCreatedMessage;
    await loginAsOperation(cerebralTest, 'petitionsclerk1@example.com');
    await cerebralTest.runSequence('gotoMessagesSequence', {
      box: 'inbox',
      queue: 'my',
    });
    messages = cerebralTest.getState('messages');
    foundMessage = messages.find(
      message =>
        message.docketNumber === docketNumber &&
        message.messageId === messageId,
    );
    expect(foundMessage).toMatchObject(expectedMessageResult);

    await cerebralTest.runSequence('gotoMessagesSequence', {
      box: 'inbox',
      queue: 'section',
    });
    messages = cerebralTest.getState('messages');
    foundMessage = messages.find(
      message =>
        message.docketNumber === docketNumber &&
        message.messageId === messageId,
    );
    expect(foundMessage).toMatchObject(expectedMessageResult);

    await cerebralTest.runSequence('gotoMessageDetailSequence', {
      docketNumber,
      parentMessageId: messageId,
    });
    await cerebralTest.runSequence('openCompleteMessageModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'form.message',
      value: 'Completed message.',
    });
    await cerebralTest.runSequence('completeMessageSequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({});

    await refreshElasticsearchIndex();
    await cerebralTest.runSequence('gotoMessagesSequence', {
      box: 'completed',
      queue: 'my',
    });
    let completedMessagesFormatted = runCompute(formattedMessages, {
      state: cerebralTest.getState(),
    });
    expect(
      completedMessagesFormatted.messages.find(
        message => message.messageId === messageId,
      ),
    ).toBeDefined();

    await cerebralTest.runSequence('gotoMessagesSequence', {
      box: 'completed',
      queue: 'section',
    });
    completedMessagesFormatted = runCompute(formattedMessages, {
      state: cerebralTest.getState(),
    });
    expect(
      completedMessagesFormatted.messages.find(
        message => message.messageId === messageId,
      ),
    ).toBeDefined();

    await userSendsMessageOperation(
      cerebralTest,
      messageSubjectForJudge,
      JUDGES_CHAMBERS.COHENS_CHAMBERS_SECTION.section,
      judgeCohenUserId,
    );
    await loginAsOperation(cerebralTest, 'judgecohen@example.com');
    await cerebralTest.runSequence('gotoDashboardSequence');
    expect(cerebralTest.getState('currentPage')).toEqual('DashboardJudge');

    messages = cerebralTest.getState('messages');
    const expectedMessage = messages.find(
      message => message.subject === messageSubjectForJudge,
    );
    expect(expectedMessage).toMatchObject(expectedMessageResult);
  }, 300000);
});
