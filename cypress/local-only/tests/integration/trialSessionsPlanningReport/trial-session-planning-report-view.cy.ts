import { formatNow, FORMATS } from '@shared/business/utilities/DateHandler';
import { loginAsDocketClerk1 } from '../../../../helpers/authentication/login-as-helpers';

const selectLastOption = (selector: string): void => {
  cy.get(selector)
    .find('option')
    .last()
    .then(option => {
      const optionValue = option.val()!;
      cy.get(selector).select(optionValue);
    });
};

const openTrialSessionPlanningReport = (): void => {
  loginAsDocketClerk1();
  cy.get('[data-testid="trial-session-link"]').click();
  cy.get('[data-testid="trial-session-planning-report-button"]').click();
  selectLastOption(
    '[data-testid="trial-session-planning-report-term-selector"]',
  );
  selectLastOption(
    '[data-testid="trial-session-planning-report-year-selector"]',
  );
  cy.get('[data-testid="modal-button-confirm"]').click();
  cy.get('[data-testid="cities-not-calendared-in-past-two-terms-table"]');
};

const openTrialLocationView = (trialLocation: string): void => {
  openTrialSessionPlanningReport();
  cy.get(`[data-testid="trial-location-link-${trialLocation}"] > a`).click();
};

describe('Trial Sessions Planning', () => {
  describe('Trial Sessions Planning Report View', () => {
    it('should not display errors when user has not selected any option in dropdowns', () => {
      loginAsDocketClerk1();
      cy.get('[data-testid="trial-session-link"]').click();
      cy.get('[data-testid="trial-session-planning-report-button"]').click();

      selectLastOption(
        '[data-testid="trial-session-planning-report-term-selector"]',
      );

      cy.get(
        '[data-testid="trial-session-planning-report-modal-term-error"]',
      ).should('not.exist');

      cy.get(
        '[data-testid="trial-session-planning-report-modal-year-error"]',
      ).should('not.exist');

      selectLastOption(
        '[data-testid="trial-session-planning-report-year-selector"]',
      );

      cy.get(
        '[data-testid="trial-session-planning-report-modal-term-error"]',
      ).should('not.exist');

      cy.get(
        '[data-testid="trial-session-planning-report-modal-year-error"]',
      ).should('not.exist');

      cy.get('[data-testid="modal-button-confirm"]').click();

      cy.get('[data-testid="cities-not-calendared-in-past-two-terms-table"]');

      cy.get('[data-testid="dropdown-select-report"]').click();
      cy.get('[data-testid="trial-session-planning-btn"]').click();

      selectLastOption(
        '[data-testid="trial-session-planning-report-term-selector"]',
      );

      selectLastOption(
        '[data-testid="trial-session-planning-report-year-selector"]',
      );

      cy.get(
        '[data-testid="trial-session-planning-report-modal-term-error"]',
      ).should('not.exist');

      cy.get(
        '[data-testid="trial-session-planning-report-modal-year-error"]',
      ).should('not.exist');

      cy.get('[data-testid="modal-button-confirm"]').click();
    });
    describe('Trial Location View', () => {
      afterEach(() => {
        cy.task('deleteAllFilesInFolder', 'cypress/downloads');
      });

      it('should render and export eligible cases for location', () => {
        const trialLocation = 'Birmingham, Alabama';
        const [trialCity, trialState] = trialLocation.split(', ');

        openTrialLocationView(trialLocation);

        assertReportCountMatchesRows(
          'trial-location-eligible-table',
          'eligible-cases-count',
        ).then($table => {
          const tableRowCount = $table.find('tbody tr').length;
          cy.get('[data-testid="export-report"]').click();

          const today = formatNow(FORMATS.YEAR);
          const fileName = `Eligible Cases - ${trialCity}_${trialState}_${today}.csv`;
          cy.readFile(`cypress/downloads/${fileName}`, 'utf-8').should(
            fileContent => {
              const totalCasesInReport = fileContent
                .split('\n')
                .filter((str: string) => !!str).length;
              expect(totalCasesInReport).to.equal(tableRowCount + 1);
            },
          );
        });
      });

      it('should return to Trial Session Planning Report', () => {
        openTrialLocationView('Birmingham, Alabama');
        cy.get('[data-testid="back-to-planning-report-button"]').click();
        cy.get('[data-testid="loading-overlay"]').should('not.exist');
        cy.get('[data-testid="cities-not-calendared-in-past-two-terms-table"]');
      });

      it('should render and export blocked cases for location', () => {
        const trialLocation = 'Anchorage, Alaska';
        const [trialCity, trialState] = trialLocation.split(', ');

        openTrialLocationView(trialLocation);

        cy.get('[data-testid="blocked-cases-tab"]').click();

        assertReportCountMatchesRows(
          'trial-location-blocked-table',
          'blocked-cases-count',
        ).then($table => {
          const tableRowCount = $table.find('tbody tr').length;
          cy.get('[data-testid="export-report"]').click();

          const today = formatNow(FORMATS.YEAR);
          const fileName = `Blocked Cases Report - ${trialCity}_${trialState}_${today}.csv`;
          cy.readFile(`cypress/downloads/${fileName}`, 'utf-8').should(
            fileContent => {
              const totalCasesInReport = fileContent
                .split('\n')
                .filter((str: string) => !!str).length;
              expect(totalCasesInReport).to.equal(tableRowCount + 1);
            },
          );
        });
      });
    });
  });

  function assertReportCountMatchesRows(
    tableTestId: string,
    countTestId: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy.get(`[data-testid="${tableTestId}"]`).should($table => {
      const countText = Cypress.$(`[data-testid="${countTestId}"]`).text();
      const match = countText.match(/Count:\s*(\d+)/);
      if (!match) {
        throw new Error(`Could not read the displayed ${countTestId}`);
      }

      const rowCount = $table.find('tbody tr').length;
      expect(rowCount).to.be.greaterThan(0);
      expect(rowCount).to.equal(Number(match[1]));
    });
  }
});
