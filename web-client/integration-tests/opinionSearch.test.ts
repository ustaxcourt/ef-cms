import { ADVANCED_SEARCH_TABS } from '../../shared/src/business/entities/EntityConstants';
import { loginAsOperation, setupTest } from './helpers';

describe('Opinion search', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  describe('internal', () => {
    it('should preserve the warning message when the user routes back to search from their dashboard', async () => {
      await loginAsOperation(cerebralTest, 'docketclerk1@example.com');
      await cerebralTest.runSequence('gotoDashboardSequence');
      await cerebralTest.runSequence('gotoAdvancedSearchSequence');

      const stateOfAdvancedSearch = cerebralTest.getState('advancedSearchTab');

      expect(stateOfAdvancedSearch).toEqual(ADVANCED_SEARCH_TABS.CASE);
    });
  });

  describe('external', () => {
    it('should preserve the warning message when the user routes back to search from their dashboard', async () => {
      await loginAsOperation(cerebralTest, 'privatePractitioner1@example.com');
      await cerebralTest.runSequence('gotoDashboardSequence');
      await cerebralTest.runSequence('gotoAdvancedSearchSequence');

      const stateOfAdvancedSearch = cerebralTest.getState('advancedSearchTab');

      expect(stateOfAdvancedSearch).toEqual(ADVANCED_SEARCH_TABS.CASE);
    });
  });
});
