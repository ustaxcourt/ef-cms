import { checkA11y } from '../../../support/generalCommands/checkA11y';
import {
  loginAsCaseServicesSupervisor,
  loginAsDocketClerk,
  loginAsPetitionsClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { getCypressEnv } from '../../../../helpers/env/cypressEnvironment';
import {
  STJ_SEED_CALENDARED_TRIAL_SESSION_ID,
  STJ_SEED_UNCALENDARED_TRIAL_SESSION_ID,
} from '@web-api/persistence/postgres/utils/seed/fixtures/cases/casesStjTrialSession';

const STJ_ELIGIBLE_TEXT = 'Case is STJ eligible';

const stjIcon = (docketNumber: string) =>
  `[data-testid="case-stj-eligible-icon-${docketNumber}"]`;

const calendaredTabs = [
  {
    hiddenDocketNumbers: ['466-26'],
    panelId: '#open-cases',
    stjDocketNumbers: ['462-26'],
    tabId: '#open-cases-tab',
  },
  {
    hiddenDocketNumbers: ['463-26'],
    panelId: '#inactive-cases',
    stjDocketNumbers: ['467-26'],
    tabId: '#inactive-cases-tab',
  },
  {
    hiddenDocketNumbers: ['463-26', '466-26'],
    panelId: '#all-cases',
    stjDocketNumbers: ['462-26', '467-26'],
    tabId: '#all-cases-tab',
  },
];

const roles = [
  { login: loginAsCaseServicesSupervisor, name: 'case services supervisor' },
  { login: loginAsDocketClerk, name: 'docket clerk' },
  { login: loginAsPetitionsClerk, name: 'petitions clerk' },
];

describe('Trial Session Details - STJ eligible cases', () => {
  beforeEach(() => {
    Cypress.session.clearCurrentSessionData();
  });

  describe('desktop', () => {
    roles.forEach(({ login, name }) => {
      it(`should show the STJ eligible icon with a tooltip on the Eligible Cases tab for a ${name}`, () => {
        login();
        cy.visit(
          `/trial-session-detail/${STJ_SEED_UNCALENDARED_TRIAL_SESSION_ID}`,
        );

        cy.get('#upcoming-sessions').within(() => {
          cy.get(stjIcon('460-26'))
            .should('have.class', 'visibility-visible')
            .and('have.attr', 'title', STJ_ELIGIBLE_TEXT)
            .and('have.attr', 'tabindex', '0');
          cy.get(stjIcon('460-26')).focus();
          cy.get(stjIcon('460-26')).should('have.focus');
          cy.get(stjIcon('461-26'))
            .should('have.class', 'visibility-hidden')
            .and('not.have.attr', 'tabindex');
          cy.get(`button${stjIcon('460-26')}`).should('not.exist');
        });

        checkA11y();
      });

      it(`should show the STJ eligible icon on the Open, Inactive and All Cases tabs for a ${name}`, () => {
        login();
        cy.visit(
          `/trial-session-detail/${STJ_SEED_CALENDARED_TRIAL_SESSION_ID}`,
        );

        calendaredTabs.forEach(
          ({ hiddenDocketNumbers, panelId, stjDocketNumbers, tabId }) => {
            cy.get(tabId).click();
            cy.get(panelId).within(() => {
              stjDocketNumbers.forEach(docketNumber => {
                cy.get(stjIcon(docketNumber))
                  .should('have.class', 'visibility-visible')
                  .and('have.attr', 'title', STJ_ELIGIBLE_TEXT)
                  .and('have.attr', 'tabindex', '0');
                cy.get(stjIcon(docketNumber)).focus();
                cy.get(stjIcon(docketNumber)).should('have.focus');
              });
              hiddenDocketNumbers.forEach(docketNumber => {
                cy.get(stjIcon(docketNumber))
                  .should('have.class', 'visibility-hidden')
                  .and('not.have.attr', 'tabindex');
              });
            });
          },
        );

        checkA11y();
      });
    });
  });

  describe('mobile', () => {
    beforeEach(() => {
      cy.viewport('iphone-x');
    });

    it('should show the STJ eligible button on the Eligible Cases tab only for STJ eligible cases', () => {
      loginAsCaseServicesSupervisor();
      cy.visit(
        `/trial-session-detail/${STJ_SEED_UNCALENDARED_TRIAL_SESSION_ID}`,
      );

      cy.get('#upcoming-sessions').within(() => {
        cy.get(`button${stjIcon('460-26')}`).should('be.visible');
        cy.get(stjIcon('461-26'))
          .should('have.class', 'visibility-hidden')
          .and('not.match', 'button');
      });
    });

    it('should show the STJ eligible button on the Open, Inactive and All Cases tabs only for STJ eligible cases', () => {
      loginAsCaseServicesSupervisor();
      cy.visit(`/trial-session-detail/${STJ_SEED_CALENDARED_TRIAL_SESSION_ID}`);

      calendaredTabs.forEach(
        ({ hiddenDocketNumbers, panelId, stjDocketNumbers, tabId }) => {
          cy.get(tabId).click();
          cy.get(panelId).within(() => {
            stjDocketNumbers.forEach(docketNumber => {
              cy.get(`button${stjIcon(docketNumber)}`).should('be.visible');
            });
            hiddenDocketNumbers.forEach(docketNumber => {
              cy.get(stjIcon(docketNumber))
                .should('have.class', 'visibility-hidden')
                .and('not.match', 'button');
            });
          });
        },
      );
    });

    it('should open the STJ eligible modal when the icon is pressed, and close it with the Close button', () => {
      loginAsCaseServicesSupervisor();
      cy.visit(`/trial-session-detail/${STJ_SEED_CALENDARED_TRIAL_SESSION_ID}`);
      cy.get('#open-cases-tab').click();

      cy.get(`button${stjIcon('462-26')}`).click();

      cy.get('[data-testid="confirm-modal-header"]')
        .should('contain.text', STJ_ELIGIBLE_TEXT)
        .and('have.focus');
      checkA11y();

      cy.get('[data-testid="modal-confirm"]').should('have.text', 'Close');
      cy.get('[data-testid="modal-confirm"]').click();
      cy.get('[data-testid="confirm-modal-header"]').should('not.exist');
    });
  });

  describe('public trial session details', () => {
    it('should render STJ eligible icons as visibility-hidden placeholders on public open cases', () => {
      const { publicSiteUrl } = getCypressEnv();

      cy.origin(
        publicSiteUrl,
        {
          args: {
            publicSiteUrl,
            stjEligibleDocketNumber: '462-26',
            trialSessionId: STJ_SEED_CALENDARED_TRIAL_SESSION_ID,
          },
        },
        ({ publicSiteUrl: url, stjEligibleDocketNumber, trialSessionId }) => {
          cy.visit(`${url}/trial-session-detail/${trialSessionId}`);

          cy.get(
            `[data-testid="trial-session-detail-row-${stjEligibleDocketNumber}L"]`,
          ).should('exist');
          cy.get(
            `[data-testid="case-stj-eligible-icon-${stjEligibleDocketNumber}"]`,
          ).should('have.class', 'visibility-hidden');
        },
      );
    });
  });
});
