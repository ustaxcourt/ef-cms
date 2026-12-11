import { FORMATS } from '@shared/business/utilities/DateHandler';
import { formattedCaseDetail } from '../../src/presenter/computeds/formattedCaseDetail';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../../src/withAppContext';
import type { setupTest } from '../helpers';

export const docketClerkAddsDocketEntryForTrialExhibitOperation = async (
  cerebralTest: ReturnType<typeof setupTest>,
  { draftOrderIndex }: { draftOrderIndex: number },
): Promise<void> => {
  const caseDetailFormatted = runCompute(
    withAppContextDecorator(formattedCaseDetail),
    {
      state: cerebralTest.getState(),
    },
  );

  const { docketEntryId } = cerebralTest.draftOrders[draftOrderIndex];

  const draftOrderDocument = caseDetailFormatted.draftDocuments.find(
    doc => doc.docketEntryId === docketEntryId,
  );

  expect(draftOrderDocument).toBeTruthy();

  await cerebralTest.runSequence('gotoAddCourtIssuedDocketEntrySequence', {
    docketEntryId: draftOrderDocument?.docketEntryId,
    docketNumber: cerebralTest.docketNumber,
  });

  await cerebralTest.runSequence(
    'updateCourtIssuedDocketEntryFormValueSequence',
    {
      key: 'eventCode',
      value: 'TE',
    },
  );

  await cerebralTest.runSequence(
    'updateCourtIssuedDocketEntryFormValueSequence',
    {
      key: 'documentType',
      value: 'Trial Exhibits',
    },
  );

  await cerebralTest.runSequence('formatAndUpdateDateFromDatePickerSequence', {
    key: 'filingDate',
    toFormat: FORMATS.ISO,
    value: '01/01/2000',
  });

  await cerebralTest.runSequence('saveCourtIssuedDocketEntrySequence');

  expect(cerebralTest.getState('validationErrors')).toEqual({});
};

export const docketClerkAddsDocketEntryForTrialExhibit = (
  cerebralTest: ReturnType<typeof setupTest>,
  options: { draftOrderIndex: number },
): void => {
  it('Docket Clerk adds a docket entry for a Trial Exhibit from the given draft', async () => {
    await docketClerkAddsDocketEntryForTrialExhibitOperation(
      cerebralTest,
      options,
    );
  });
};
