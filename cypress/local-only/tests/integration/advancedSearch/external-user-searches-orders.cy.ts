import {
  addOrderToDocketEntry,
  createOrder,
} from '../../../../helpers/caseDetail/docketRecord/courtIssuedFiling/create-order-and-decision';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { dismissPaperServiceNotice } from '../../../../helpers/grantDenyMotion/grant-deny-motion-helpers';
import {
  loginAsDocketClerk1,
  loginAsPrivatePractitioner,
} from '../../../../helpers/authentication/login-as-helpers';
import { retry } from '../../../../helpers/retry';

const openCaseAsDocketClerk = (docketNumber: string): void => {
  loginAsDocketClerk1();
  goToCase(docketNumber);
  cy.get('[data-testid="docket-record-table"]').should(
    'contain.text',
    'Petition',
  );
};

const createAndServeOrder = ({
  contents,
  title,
}: {
  contents: string;
  title: string;
}): void => {
  createOrder({ contents, title });
  addOrderToDocketEntry();
  dismissPaperServiceNotice();
  cy.get('[data-testid="case-detail-menu-button"]').should('be.visible');
};

describe('Private privatePractitioner', () => {
  it('should allow for searching for orders after serving them if not sealed', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        openCaseAsDocketClerk(docketNumber);
        createAndServeOrder({
          contents: "welcome' & flavortown.",
          title: 'Order one',
        });
        createAndServeOrder({
          contents: "leaving' $ flavortown.",
          title: 'Order two',
        });
        createAndServeOrder({
          contents: 'welcome to flavortown',
          title: 'Order three',
        });
        createAndServeOrder({
          contents: 'Coca-cola',
          title: `testing title search ${docketNumber}`,
        });

        loginAsPrivatePractitioner();
        cy.get('[data-testid="advanced-search-link"]').click();
        cy.get('[data-testid="order-search-tab"]').click();
        cy.get('#docket-number').type(docketNumber);

        cy.get('[data-testid="keyword-search-input"]').type(
          'welcome + leaving',
        );
        cy.get('[data-testid="submit-order-advanced-search-button"]').click();
        cy.get('#no-search-results > .margin-top-4').should('be.visible');

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type('& flavortown');
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 3
            );
          });
        });

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type(
            '"to flavortown"',
          );
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 1
            );
          });
        });

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type(
            'cola | "welcome to"',
          );
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 2
            );
          });
        });

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type(
            `testing & ${docketNumber}`,
          );
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 1
            );
          });
        });

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type('flavortown.');
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 3
            );
          });
        });

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type('welcome');
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 2
            );
          });
        });

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type('leaving');
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 1
            );
          });
        });
      },
    );
  });

  it('should not show orders in a sealed case to unassociated user in search results', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        openCaseAsDocketClerk(docketNumber);
        createAndServeOrder({
          contents: 'welcome to flavortown',
          title: `Sealed case order one ${docketNumber}`,
        });
        createAndServeOrder({
          contents: 'leaving flavortown',
          title: `Sealed case order two ${docketNumber}`,
        });

        cy.get('[data-testid="search-link"]').click();
        cy.get('[data-testid="order-search-tab"]').click();
        cy.get('#docket-number').type(docketNumber);
        cy.get('[data-testid="keyword-search-input"]').clear();
        cy.get('[data-testid="keyword-search-input"]').type('flavortown');
        retry(() => {
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 2
            );
          });
        });

        goToCase(docketNumber);
        cy.get('[data-testid="tab-case-information"] > .button-text').click();
        cy.get('[data-testid="seal-case-button"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        loginAsPrivatePractitioner();

        cy.get('[data-testid="advanced-search-link"]').click();
        cy.get('[data-testid="order-search-tab"]').click();
        cy.get('#docket-number').type(docketNumber);

        cy.get('[data-testid="keyword-search-input"]').clear();
        cy.get('[data-testid="keyword-search-input"]').type('flavortown');
        cy.get('[data-testid="submit-order-advanced-search-button"]').click();
        cy.get('#no-search-results').should('be.visible');
      },
    );
  });

  it('should not show sealed orders in an unsealed case to unassociated user in search results', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        openCaseAsDocketClerk(docketNumber);
        createAndServeOrder({
          contents: 'welcome to flavortown',
          title: 'Unsealed order',
        });
        createAndServeOrder({
          contents: 'leaving to flavortown',
          title: 'Sealed order',
        });

        cy.get('#docket-record-table tr')
          .last()
          .find('[data-testid^="seal-docket-entry-button-"]')
          .click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        loginAsPrivatePractitioner();

        cy.get('[data-testid="advanced-search-link"]').click();
        cy.get('[data-testid="order-search-tab"]').click();
        cy.get('#docket-number').type(docketNumber);

        cy.get('[data-testid="keyword-search-input"]').clear();
        cy.get('[data-testid="keyword-search-input"]').type('flavortown');
        retry(() => {
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 1
            );
          });
        });
      },
    );
  });

  it('should show sealed-from-public orders in an unsealed case to associated user in search results', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        openCaseAsDocketClerk(docketNumber);
        createAndServeOrder({
          contents: 'welcome to flavortown',
          title: 'Unsealed order',
        });
        createAndServeOrder({
          contents: 'leaving flavortown',
          title: 'Sealed from public order',
        });

        cy.get('#docket-record-table tr')
          .last()
          .find('[data-testid^="seal-docket-entry-button-"]')
          .click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        cy.get('[data-testid="tab-case-information"] > .button-text').click();
        cy.get('[data-testid="tab-parties"] > .button-text').click();
        cy.get('[data-testid="practitioner-search-input"]').clear();
        cy.get('[data-testid="practitioner-search-input"]').type('PT5432');
        cy.get('.usa-search__submit-text').click();
        cy.get('[data-testid="practitioner-representing-0"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        loginAsPrivatePractitioner('privatePractitioner1@example.com');

        cy.get('[data-testid="advanced-search-link"]').click();
        cy.get('[data-testid="order-search-tab"]').click();
        cy.get('#docket-number').type(docketNumber);

        retry(() => {
          cy.get('[data-testid="keyword-search-input"]').clear();
          cy.get('[data-testid="keyword-search-input"]').type('flavortown');
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 2
            );
          });
        });
      },
    );
  });

  it('should not show sealed-from-all orders in an unsealed case to associated user in search results', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        openCaseAsDocketClerk(docketNumber);
        createAndServeOrder({
          contents: 'welcome to flavortown',
          title: 'Unsealed order',
        });
        createAndServeOrder({
          contents: 'leaving flavortown',
          title: 'Sealed from all order',
        });

        cy.get('[data-testid="tab-case-information"] > .button-text').click();
        cy.get('[data-testid="tab-parties"] > .button-text').click();
        cy.get('[data-testid="practitioner-search-input"]').clear();
        cy.get('[data-testid="practitioner-search-input"]').type('PT5432');
        cy.get('.usa-search__submit-text').click();
        cy.get('[data-testid="practitioner-representing-0"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        cy.get('[data-testid="tab-docket-record"] > .button-text').click();
        cy.get('#docket-record-table tr')
          .last()
          .find('[data-testid^="seal-docket-entry-button-"]')
          .click();
        cy.get('#docket-entry-sealed-to-external').click();
        cy.get('[data-testid="modal-button-confirm"]').click();

        loginAsPrivatePractitioner('privatePractitioner1@example.com');

        cy.get('[data-testid="advanced-search-link"]').click();
        cy.get('[data-testid="order-search-tab"]').click();
        cy.get('#docket-number').type(docketNumber);

        retry(() => {
          cy.get('[data-testid="submit-order-advanced-search-button"]').click();
          return cy.get('body').then(body => {
            return (
              body.find(`[data-testid="docket-number-${docketNumber}"]`)
                .length === 1
            );
          });
        });
      },
    );
  });
});
