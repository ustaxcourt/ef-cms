import { refreshElasticsearchIndex } from '../helpers';
import type { setupTest } from '../helpers';

export const docketClerkSealsCaseOperation = async (
  cerebralTest: ReturnType<typeof setupTest>,
): Promise<void> => {
  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  expect(cerebralTest.getState('caseDetail.sealedDate')).toBeUndefined();

  await cerebralTest.runSequence('sealCaseSequence');

  expect(cerebralTest.getState('caseDetail.sealedDate')).toBeDefined();
  expect(cerebralTest.getState('caseDetail.isSealed')).toEqual(true);

  await refreshElasticsearchIndex();
};

export const docketClerkSealsCase = (
  cerebralTest: ReturnType<typeof setupTest>,
): void => {
  it('Docketclerk seals a case', async () => {
    await docketClerkSealsCaseOperation(cerebralTest);
  });
};
