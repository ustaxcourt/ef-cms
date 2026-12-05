import { formattedTrialSessionDetails as formattedTrialSessionDetailsComputed } from '../../src/presenter/computeds/formattedTrialSessionDetails';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { waitForCondition } from '../helpers';
import { withAppContextDecorator } from '../../src/withAppContext';

const formattedTrialSessionDetails = withAppContextDecorator(
  formattedTrialSessionDetailsComputed,
);

export const docketClerkEditsTrialSession = (
  cerebralTest,
  overrides: {
    fieldToUpdate?: string;
    valueToUpdate?: string | { name: string; userId: string };
  } = {},
) => {
  return it('Docket clerk edits trial session', async () => {
    await cerebralTest.runSequence('gotoEditTrialSessionSequence', {
      trialSessionId: cerebralTest.trialSessionId,
    });
    expect(cerebralTest.getState('currentPage')).toEqual('EditTrialSession');

    const mockNote = 'hello';
    await cerebralTest.runSequence('updateTrialSessionFormDataSequence', {
      key: overrides.fieldToUpdate || 'notes',
      value: overrides.valueToUpdate || mockNote,
    });

    await cerebralTest.runSequence('updateTrialSessionSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});

    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'TrialSessionDetails' &&
        cerebralTest.getState('alertSuccess.message') ===
          'Trial session updated.' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 60000,
    });
    expect(cerebralTest.getState('currentPage')).toEqual('TrialSessionDetails');

    const formatted = runCompute(formattedTrialSessionDetails, {
      state: cerebralTest.getState(),
    });

    const receivedUpdatedValue = overrides.fieldToUpdate
      ? formatted[overrides.fieldToUpdate]
      : formatted.notes;
    const expectedUpdatedValue = overrides.valueToUpdate || mockNote;

    expect(receivedUpdatedValue).toEqual(expectedUpdatedValue);
  }, 60000);
};
