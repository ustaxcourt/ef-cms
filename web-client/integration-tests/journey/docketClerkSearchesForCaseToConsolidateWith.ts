export const docketClerkSearchesForCaseToConsolidateWithOperation = async (
  cerebralTest,
): Promise<void> => {
  if (!cerebralTest.leadDocketNumber) {
    throw new Error('Lead docket number is required for consolidation search');
  }

  cerebralTest.setState('modal.searchTerm', cerebralTest.leadDocketNumber);

  await cerebralTest.runSequence('submitCaseSearchForConsolidationSequence', {
    docketNumber: cerebralTest.leadDocketNumber,
  });
  const foundCaseDetail = cerebralTest.getState('modal.caseDetail');
  if (!foundCaseDetail) {
    throw new Error('Case search failed to find case detail');
  }
  expect(foundCaseDetail.docketNumber).toEqual(cerebralTest.leadDocketNumber);
};

export const docketClerkSearchesForCaseToConsolidateWith = cerebralTest => {
  return it('Docket clerk searches for case to consolidate with', async () => {
    await docketClerkSearchesForCaseToConsolidateWithOperation(cerebralTest);
  });
};
