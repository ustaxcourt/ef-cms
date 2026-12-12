import { refreshElasticsearchIndex } from '../helpers';

export const practitionerViewsDashboard = cerebralTest => {
  return it('Practitioner views dashboard', async () => {
    await refreshElasticsearchIndex();
    await cerebralTest.runSequence('gotoDashboardSequence');
    expect(cerebralTest.getState('currentPage')).toEqual(
      'DashboardExternalUser',
    );
    expect(cerebralTest.getState('openCases').length).toBeGreaterThan(0);
    const openCases = cerebralTest.getState('openCases');
    expect(
      openCases.some(
        openCase => openCase.docketNumber === cerebralTest.docketNumber,
      ),
    ).toBe(true);
  });
};
