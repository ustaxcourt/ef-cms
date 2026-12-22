import { checkA11y } from '../../../support/generalCommands/checkA11y';
import { formatNow, FORMATS } from '@shared/business/utilities/DateHandler';
import {
  loginAsAdc,
  loginAsAdmissionsClerk,
  loginAsCaseServicesSupervisor,
  loginAsClerkOfCourt,
  loginAsColvin,
  loginAsColvinChambers,
  loginAsDocketClerk,
  loginAsFloater,
  loginAsGeneral,
  loginAsPetitionsClerk,
  loginAsReportersOffice,
  loginAsTrialClerk,
} from '../../../../helpers/authentication/login-as-helpers';

const STJ_ELIGIBLE_TEXT = 'Case is STJ eligible';
const TRIAL_LOCATION_URL = `/trial-location/${encodeURIComponent('Austin, Texas')}/winter/2027`;

const stjIcon = (docketNumber: string): string =>
  `[data-testid="case-stj-eligible-icon-${docketNumber}"]`;

const tabs = [
  {
    description: 'Eligible Cases',
    exportFilePrefix: 'Eligible Cases',
    notEligibleDocketNumber: '461-26',
    stjEligibleDocketNumbers: ['460-26'],
    tab: '[data-testid="eligible-cases-sessions-tab"]',
    table: '[data-testid="trial-location-eligible-table"]',
  },
  {
    description: 'Blocked Cases',
    exportFilePrefix: 'Blocked Cases Report',
    notEligibleDocketNumber: '469-26',
    stjEligibleDocketNumbers: ['468-26', '470-26'],
    tab: '[data-testid="blocked-cases-tab"]',
    table: '[data-testid="trial-location-blocked-table"]',
  },
];

const roles = [
  { login: loginAsAdc, name: 'ADC' },
  { login: () => loginAsAdmissionsClerk(), name: 'admissions clerk' },
  { login: loginAsCaseServicesSupervisor, name: 'case services supervisor' },
  { login: loginAsClerkOfCourt, name: 'clerk of court' },
  { login: loginAsColvin, name: 'judge' },
  { login: loginAsColvinChambers, name: 'chambers' },
  { login: loginAsDocketClerk, name: 'docket clerk' },
  { login: loginAsFloater, name: 'floater' },
  { login: loginAsGeneral, name: 'general' },
  { login: loginAsPetitionsClerk, name: 'petitions clerk' },
  { login: loginAsReportersOffice, name: 'reporters office' },
  { login: loginAsTrialClerk, name: 'trial clerk' },
];

describe('Trial Location - STJ eligible cases', () => {
  beforeEach(() => {
    Cypress.session.clearCurrentSessionData();
  });

  describe('desktop', () => {
    roles.forEach(({ login, name }) => {
      it(`should show the STJ eligible icon only for STJ eligible cases on both tabs for a ${name}`, () => {
        login();
        cy.visit(TRIAL_LOCATION_URL);

        tabs.forEach(
          ({
            notEligibleDocketNumber,
            stjEligibleDocketNumbers,
            tab,
            table,
          }) => {
            cy.get(tab).click();
            cy.get(table).within(() => {
              stjEligibleDocketNumbers.forEach(docketNumber => {
                cy.get(stjIcon(docketNumber))
                  .should('have.class', 'visibility-visible')
                  .and('have.attr', 'title', STJ_ELIGIBLE_TEXT);
              });
              cy.get(stjIcon(notEligibleDocketNumber)).should(
                'have.class',
                'visibility-hidden',
              );
            });
            checkA11y();
          },
        );
      });
    });
  });

  describe('export', () => {
    afterEach(() => {
      cy.task('deleteAllFilesInFolder', 'cypress/downloads');
    });

    tabs.forEach(
      ({
        description,
        exportFilePrefix,
        notEligibleDocketNumber,
        stjEligibleDocketNumbers,
        tab,
        table,
      }) => {
        it(`should include STJ eligibility in the ${description} export`, () => {
          loginAsCaseServicesSupervisor();
          cy.visit(TRIAL_LOCATION_URL);
          cy.get(tab).click();
          cy.get(table).should('be.visible');
          cy.get('[data-testid="export-report"]').click();

          cy.readFile(
            `cypress/downloads/${exportFilePrefix} - Austin_Texas_${formatNow(FORMATS.YEAR)}.csv`,
            'utf-8',
          ).then((fileContent: string) => {
            const [header, ...rows] = fileContent.trim().split(/\r?\n/);
            const rowFor = (docketNumber: string): string | undefined =>
              rows.find(row => row.startsWith(`"${docketNumber}`));

            expect(header).to.match(/"STJ Eligibility"$/);
            stjEligibleDocketNumbers.forEach(docketNumber => {
              expect(rowFor(docketNumber)).to.match(/,"Eligible"$/);
            });
            expect(rowFor(notEligibleDocketNumber)).to.match(
              /,"Not Eligible"$/,
            );
          });
        });
      },
    );
  });

  describe('mobile', () => {
    beforeEach(() => {
      cy.viewport('iphone-x');
    });

    tabs.forEach(
      ({
        description,
        notEligibleDocketNumber,
        stjEligibleDocketNumbers,
        tab,
        table,
      }) => {
        it(`should open and close the STJ eligible modal from the ${description} tab`, () => {
          loginAsCaseServicesSupervisor();
          cy.visit(TRIAL_LOCATION_URL);
          cy.get(tab).click();

          cy.get(table).within(() => {
            cy.get(stjIcon(notEligibleDocketNumber))
              .should('have.class', 'visibility-hidden')
              .and('not.match', 'button');
            cy.get(`button${stjIcon(stjEligibleDocketNumbers[0])}`).click();
          });

          cy.get('[data-testid="confirm-modal-header"]')
            .should('contain.text', STJ_ELIGIBLE_TEXT)
            .and('have.focus');
          checkA11y();

          cy.get('[data-testid="modal-confirm"]').click();
          cy.get('[data-testid="confirm-modal-header"]').should('not.exist');
        });
      },
    );
  });
});
