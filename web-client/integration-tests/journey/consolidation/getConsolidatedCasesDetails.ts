export const getConsolidatedCasesDetails = (
  cerebralTest,
  docketNumber: string | (() => string),
) => {
  return it('should set case detail on state for each case in the consolidated cases group', async () => {
    const resolvedDocketNumber =
      typeof docketNumber === 'function' ? docketNumber() : docketNumber;

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: resolvedDocketNumber,
    });

    const consolidatedCases = cerebralTest.getState(
      'caseDetail.consolidatedCases',
    );

    const consolidatedCaseDetailGroup: RawCase[] = [];
    for (const consolidatedCase of consolidatedCases) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: consolidatedCase.docketNumber,
      });
      consolidatedCaseDetailGroup.push(cerebralTest.getState('caseDetail'));
    }

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: resolvedDocketNumber,
    });

    cerebralTest.consolidatedCaseDetailGroup = consolidatedCaseDetailGroup;
  });
};
