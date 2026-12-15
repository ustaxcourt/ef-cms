import { addToTrialSessionModalHelper as addToTrialSessionModalHelperComputed } from '@web-client/presenter/computeds/addToTrialSessionModalHelper';
import { runCompute } from '@web-client/presenter/test.cerebral';
import {
  waitForExpectedItem,
  waitForExpectedItemToExist,
  waitForLoadingComponentToHide,
  waitForModalsToHide,
} from '../helpers';
import { withAppContextDecorator } from '@web-client/withAppContext';

const addToTrialSessionModalHelper = withAppContextDecorator(
  addToTrialSessionModalHelperComputed,
);

export const petitionsClerkManuallyAddsCaseToTrialOperation = async (
  cerebralTest,
): Promise<void> => {
  const caseToAdd =
    cerebralTest.casesReadyForTrial[cerebralTest.casesReadyForTrial.length - 1];

  cerebralTest.manuallyAddedTrialCaseDocketNumber = caseToAdd.docketNumber;

  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: caseToAdd.docketNumber,
  });

  await cerebralTest.runSequence('openAddToTrialModalSequence');

  let modalHelper = await runCompute(addToTrialSessionModalHelper, {
    state: cerebralTest.getState(),
  });

  expect(modalHelper.showSessionNotSetAlert).toEqual(false);

  await cerebralTest.runSequence('updateModalValueSequence', {
    key: 'showAllLocations',
    value: true,
  });

  modalHelper = await runCompute(addToTrialSessionModalHelper, {
    state: cerebralTest.getState(),
  });

  expect(modalHelper.trialSessionStatesSorted[0]).toEqual('Remote');
  expect(modalHelper.trialSessionStatesSorted[1]).toEqual('Alabama');

  await cerebralTest.runSequence('updateModalValueSequence', {
    key: 'trialSessionId',
    value: cerebralTest.trialSessionId,
  });

  // Because the selected trial session is not yet calendared, we should show
  // the alert in the UI stating so.
  modalHelper = await runCompute(addToTrialSessionModalHelper, {
    state: cerebralTest.getState(),
  });

  expect(modalHelper.showSessionNotSetAlert).toEqual(true);

  await cerebralTest.runSequence('addCaseToTrialSessionSequence');

  await waitForLoadingComponentToHide({ cerebralTest });
  await waitForModalsToHide({ cerebralTest });
  await waitForExpectedItem({
    cerebralTest,
    currentItem: 'alertSuccess.message',
    expectedItem: 'Case scheduled for trial.',
  });
  await waitForExpectedItemToExist({
    cerebralTest,
    currentItem: 'trialSessionJudge.userId',
  });

  const trialSessionJudge = cerebralTest.getState('trialSessionJudge');
  expect(trialSessionJudge).toMatchObject(
    expect.objectContaining({
      name: expect.anything(),
      userId: expect.anything(),
    }),
  );
};

export const petitionsClerkManuallyAddsCaseToTrial = cerebralTest =>
  it('Petitions clerk manually adds a case to an uncalendared trial session', async () => {
    await petitionsClerkManuallyAddsCaseToTrialOperation(cerebralTest);
  });
