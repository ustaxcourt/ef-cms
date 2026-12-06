import { formattedCaseDetail } from '../../src/presenter/computeds/formattedCaseDetail';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../../src/withAppContext';

export const docketClerkViewsDraftOrderOperation = cerebralTest => {
  const caseDetailFormatted = runCompute(
    withAppContextDecorator(formattedCaseDetail),
    {
      state: cerebralTest.getState(),
    },
  );

  const draftOrderDocument = caseDetailFormatted.draftDocuments.find(
    doc => doc.docketEntryId === cerebralTest.docketEntryId,
  );

  expect(draftOrderDocument).toBeDefined();
};

export const docketClerkViewsDraftOrder = cerebralTest =>
  it('Docket Clerk views draft order', () => {
    docketClerkViewsDraftOrderOperation(cerebralTest);
  });
