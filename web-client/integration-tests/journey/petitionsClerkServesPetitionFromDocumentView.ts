import { documentViewerHelper as documentViewerHelperComputed } from '../../src/presenter/computeds/documentViewerHelper';
import { formattedWorkQueue as formattedWorkQueueComputed } from '../../src/presenter/computeds/formattedWorkQueue';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { waitForCondition } from '../helpers';
import { withAppContextDecorator } from '../../src/withAppContext';

const formattedWorkQueue = withAppContextDecorator(formattedWorkQueueComputed);

const documentViewerHelper = withAppContextDecorator(
  documentViewerHelperComputed,
);

export const petitionsClerkServesPetitionFromDocumentViewOperation = async (
  cerebralTest,
): Promise<void> => {
  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  const petitionDocketEntryId = cerebralTest
    .getState('caseDetail.docketEntries')
    .find(d => d.eventCode === 'P').docketEntryId;

  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketEntryId: petitionDocketEntryId,
    docketNumber: cerebralTest.docketNumber,
    docketRecordTab: 'documentView',
  });

  await cerebralTest.runSequence(
    'loadDefaultDocketViewerDocumentToDisplaySequence',
  );

  let helper = runCompute(documentViewerHelper, {
    state: cerebralTest.getState(),
  });

  expect(helper.showNotServed).toBeTruthy();
  expect(helper.showServePetitionButton).toBeTruthy();

  await cerebralTest.runSequence('gotoPetitionQcSequence', {
    docketNumber: cerebralTest.docketNumber,
    redirectUrl: `/case-detail/${cerebralTest.docketNumber}/document-view?docketEntryId=${petitionDocketEntryId}`,
  });

  await cerebralTest.runSequence('updateFormValueSequence', {
    key: 'hasVerifiedIrsNotice',
    value: false,
  });

  expect(cerebralTest.getState('currentPage')).toEqual('PetitionQc');

  await cerebralTest.runSequence('saveSavedCaseForLaterSequence');

  expect(cerebralTest.getState('currentPage')).toEqual('ReviewSavedPetition');

  await cerebralTest.runSequence('openConfirmServeToIrsModalSequence');

  await cerebralTest.runSequence('clearAlertSequence');
  await cerebralTest.runSequence('serveCaseToIrsSequence');

  await waitForCondition({
    booleanExpressionCondition: () =>
      !cerebralTest.getState('progressIndicator.waitingForResponse') &&
      !cerebralTest.getState('modal.showModal') &&
      cerebralTest.getState('alertSuccess.message') ===
        'Petition served to IRS.',
    maxWait: 120000,
  });
  expect(cerebralTest.getState('alertSuccess.message')).toEqual(
    'Petition served to IRS.',
  );

  expect(cerebralTest.getState('currentPage')).toEqual('CaseDetailInternal');

  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketEntryId: petitionDocketEntryId,
    docketNumber: cerebralTest.docketNumber,
    docketRecordTab: 'documentView',
  });

  await cerebralTest.runSequence(
    'loadDefaultDocketViewerDocumentToDisplaySequence',
  );

  await waitForCondition({
    booleanExpressionCondition: (): boolean => {
      const viewerDocument = cerebralTest.getState('viewerDocumentToDisplay');
      if (viewerDocument?.docketEntryId !== petitionDocketEntryId) {
        return false;
      }

      const currentHelper = runCompute(documentViewerHelper, {
        state: cerebralTest.getState(),
      });
      return (
        !currentHelper.showServePetitionButton && !currentHelper.showNotServed
      );
    },
    maxWait: 30000,
  });

  helper = runCompute(documentViewerHelper, {
    state: cerebralTest.getState(),
  });

  expect(helper.showServePetitionButton).toBeFalsy();
  expect(helper.showNotServed).toBeFalsy();

  await cerebralTest.runSequence('gotoWorkQueueSequence');
  expect(cerebralTest.getState('currentPage')).toEqual('WorkQueue');
  await cerebralTest.runSequence('chooseWorkQueueSequence', {
    box: 'outbox',
    queue: 'section',
  });

  const formattedWorkItem = runCompute(formattedWorkQueue, {
    state: cerebralTest.getState(),
  }).find(item => item.docketNumber === cerebralTest.docketNumber);

  if (!formattedWorkItem?.editLink) {
    throw new Error(
      `Unable to find the petition work item for docket number ${cerebralTest.docketNumber}`,
    );
  }

  expect(formattedWorkItem.editLink).toContain('/document-view?docketEntryId=');
};

export const petitionsClerkServesPetitionFromDocumentView = cerebralTest =>
  it('petitions clerk serves electronic petition from document view', async () => {
    await petitionsClerkServesPetitionFromDocumentViewOperation(cerebralTest);
  }, 180000);
