import {
  waitForCondition,
  waitForLoadingComponentToHide,
  waitForModalsToHide,
} from '../helpers';

export const petitionsClerkSetsATrialSessionsScheduleOperation = async (
  cerebralTest,
): Promise<void> => {
  await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
    trialSessionId: cerebralTest.trialSessionId,
  });

  await cerebralTest.runSequence('openSetCalendarModalSequence');
  expect(cerebralTest.getState('alertWarning.message')).toBeUndefined();

  await cerebralTest.runSequence('setTrialSessionCalendarSequence');
  await waitForLoadingComponentToHide({ cerebralTest, maxWait: 120000 });
  await waitForModalsToHide({ cerebralTest, maxWait: 120000 });

  await waitForCondition({
    booleanExpressionCondition: () =>
      cerebralTest.getState('currentPage') === 'PrintPaperTrialNotices' ||
      (cerebralTest.getState('currentPage') === 'TrialSessionDetails' &&
        cerebralTest.getState('alertSuccess.message') ===
          'Eligible cases set for trial.'),
    maxWait: 30000,
  });

  if (cerebralTest.getState('currentPage') === 'PrintPaperTrialNotices') {
    expect(cerebralTest.getState('currentPage')).toBe('PrintPaperTrialNotices');
  } else {
    expect(cerebralTest.getState('currentPage')).toBe('TrialSessionDetails');
    expect(cerebralTest.getState('alertSuccess.message')).toBe(
      'Eligible cases set for trial.',
    );
  }
};

export const petitionsClerkSetsATrialSessionsSchedule = cerebralTest =>
  it('Petitions Clerk Sets A Trial Sessions Schedule', async () => {
    await petitionsClerkSetsATrialSessionsScheduleOperation(cerebralTest);
  }, 120000);
