export const docketClerkConsolidatesCasesOperation = async (
  cerebralTest,
  expectedNumberOfConsolidatedCases,
): Promise<void> => {
  cerebralTest.setState('modal.confirmSelection', true);
  await cerebralTest.runSequence('submitAddConsolidatedCaseSequence');

  expect(cerebralTest.getState('caseDetail')).toHaveProperty(
    'consolidatedCases',
  );
  expect(cerebralTest.getState('caseDetail.consolidatedCases').length).toEqual(
    expectedNumberOfConsolidatedCases,
  );
  expect(cerebralTest.getState('alertSuccess')).toMatchObject({
    message: 'Selected cases consolidated.',
  });
  expect(cerebralTest.getState('modal.showModal')).toBeUndefined();
};

export const docketClerkConsolidatesCases = (
  cerebralTest,
  expectedNumberOfConsolidatedCases,
) => {
  return it('Docket clerk consolidates cases', async () => {
    await docketClerkConsolidatesCasesOperation(
      cerebralTest,
      expectedNumberOfConsolidatedCases,
    );
  });
};
