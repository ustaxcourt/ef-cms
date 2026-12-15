import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { formattedMessages as formattedMessagesComputed } from '../src/presenter/computeds/formattedMessages';
import {
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
} from './helpers';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';
import { createNewMessageOnCaseOperation } from './journey/createNewMessageOnCase';

describe('Docket clerk consolidated case messages journey', () => {
  const cerebralTest = setupTest();
  const formattedMessages = withAppContextDecorator(formattedMessagesComputed);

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

  it('shows lead and consolidated indicators for messages on an owned case group', async () => {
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

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await createNewMessageOnCaseOperation(cerebralTest, {
      docketNumber: leadCaseDocketNumber,
      preserveCreatedMessage: false,
    });
    await createNewMessageOnCaseOperation(cerebralTest, {
      docketNumber: consolidatedCaseDocketNumber,
      preserveCreatedMessage: false,
    });

    await cerebralTest.runSequence('gotoMessagesSequence', {
      box: 'outbox',
      queue: 'section',
    });
    const sectionOutboxMessages = runCompute(formattedMessages, {
      state: cerebralTest.getState(),
    });

    const leadMessage = sectionOutboxMessages.messages.find(
      message => message.docketNumber === leadCaseDocketNumber,
    );
    expect(leadMessage).toMatchObject({
      consolidatedIconTooltipText: 'Lead case',
      inConsolidatedGroup: true,
      isLeadCase: true,
    });

    const consolidatedMessage = sectionOutboxMessages.messages.find(
      message => message.docketNumber === consolidatedCaseDocketNumber,
    );
    expect(consolidatedMessage).toMatchObject({
      consolidatedIconTooltipText: 'Consolidated case',
      inConsolidatedGroup: true,
      isLeadCase: false,
    });
  }, 180000);
});
