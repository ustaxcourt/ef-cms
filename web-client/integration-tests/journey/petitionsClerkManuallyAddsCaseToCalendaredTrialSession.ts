import { refreshElasticsearchIndex } from '../helpers';

export const petitionsClerkManuallyAddsCaseToCalendaredTrialSessionOperation =
  async (
    cerebralTest,
    caseToAdd: string,
    trialSessionId: string,
  ): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: caseToAdd,
    });

    await cerebralTest.runSequence('openAddToTrialModalSequence');

    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'showAllLocations',
      value: true,
    });

    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'trialSessionId',
      value: trialSessionId,
    });

    await cerebralTest.runSequence('addCaseToTrialSessionSequence');
    await refreshElasticsearchIndex();

    expect(cerebralTest.getState('caseDetail.trialDate')).toBeDefined();
  };

export const petitionsClerkManuallyAddsCaseToCalendaredTrialSession = (
  cerebralTest,
  createdCasesIndex,
) =>
  it('Petitions clerk manually adds a case to a calendared trial session', async () => {
    await petitionsClerkManuallyAddsCaseToCalendaredTrialSessionOperation(
      cerebralTest,
      cerebralTest.createdCases[createdCasesIndex],
      cerebralTest.trialSessionId,
    );
  });
