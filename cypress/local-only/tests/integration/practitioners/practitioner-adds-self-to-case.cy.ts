import type { Interception } from 'cypress/types/net-stubbing';
import {
  loginAsDocketClerk,
  loginAsIrsPractitioner,
  loginAsIrsPractitioner1,
  loginAsPetitionsClerk,
  loginAsPrivatePractitioner,
} from '../../../../helpers/authentication/login-as-helpers';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import {
  associateIrsPractitionerOnCase,
  associatePrivatePractitionerOnCase,
} from '../../../../helpers/practitioner/associate-practitioner-to-case';

const removePrivatePractitionerFromCase = (docketNumber: string) => {
  loginAsDocketClerk();
  goToCase(docketNumber);
  cy.get('[data-testid="tab-case-information"]').click();
  cy.get('[data-testid="tab-parties"]').click();
  cy.get('[data-testid="edit-private-practitioner-counsel"]').click();
  cy.get('[data-testid="remove-petitioner-counsel-button"]').click();
  cy.get('[data-testid="modal-button-confirm"]').click();
  cy.get('[data-testid="success-alert"]').should('be.visible');
};

const removeIrsPractitionerFromCase = (docketNumber: string) => {
  loginAsDocketClerk();
  goToCase(docketNumber);
  cy.get('[data-testid="tab-case-information"]').click();
  cy.get('[data-testid="tab-parties"]').click();
  cy.get('[data-testid="respondent-counsel"]').click();
  cy.get('[data-testid="edit-respondent-counsel-link"]').click();
  cy.get('[data-testid="remove-respondent-btn"]').click();
  cy.get('[data-testid="modal-button-confirm"]').click();
  cy.get('[data-testid="success-alert"]').should('be.visible');
};

// replays the practitioner's original request, using their auth token unless another user's is provided
const replayAssociateCaseRequest = (
  bodyOverrides = {},
  authorization?: string | string[],
) =>
  cy.get<Interception>('@associateCase').then(({ request }) =>
    cy.request({
      method: request.method,
      url: request.url,
      headers: {
        authorization: authorization ?? request.headers.authorization,
      },
      body: { ...request.body, ...bodyOverrides },
      failOnStatusCode: false,
    }),
  );

describe('Practitioner adds self to case', () => {
  beforeEach(() => {
    loginAsPetitionsClerk();
    createAndServePaperPetition().then(({ docketNumber, name }) => {
      cy.wrap(docketNumber).as('docketNumber');
      cy.wrap(name).as('petitionerName');
    });
  });

  describe('Private Practitioner', () => {
    it('prevents a private practitioner from self-associating with case if case is sealed', () => {
      cy.get('@docketNumber').then(docketNumber => {
        // add self to case and get the request /users/:userId/case/:docketNumber
        loginAsPrivatePractitioner();
        cy.intercept('PUT', `**/users/*/case/${docketNumber}`).as(
          'associateCase',
        );
        cy.get('@petitionerName').then(petitionerName => {
          associatePrivatePractitionerOnCase(docketNumber, petitionerName);
        });
        cy.wait('@associateCase').its('response.statusCode').should('eq', 200);

        // docketClerk removes privatePractitioner and seals the case
        removePrivatePractitionerFromCase(docketNumber);
        goToCase(docketNumber);
        cy.get('[data-testid="tab-case-information"]').click();
        cy.get('[data-testid="seal-case-button"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.get('.usa-alert--success').contains('Case sealed');

        replayAssociateCaseRequest().then(response => {
          expect(response.status).to.eq(403);
          expect(response.body).to.eq(
            'Cannot self associate with a sealed case',
          );
        });
      });
    });
    it('prevents a private practitioner from self-associating with case if it does not represent a filer', () => {
      cy.get('@docketNumber').then(docketNumber => {
        // add self to case and get the request /users/:userId/case/:docketNumber
        loginAsPrivatePractitioner();
        cy.intercept('PUT', `**/users/*/case/${docketNumber}`).as(
          'associateCase',
        );
        cy.get('@petitionerName').then(petitionerName => {
          associatePrivatePractitionerOnCase(docketNumber, petitionerName);
        });
        cy.wait('@associateCase').its('response.statusCode').should('eq', 200);

        removePrivatePractitionerFromCase(docketNumber);

        // replay the request with an empty filers array
        replayAssociateCaseRequest({ filers: [] }).then(response => {
          expect(response.status).to.eq(403);
          expect(response.body).to.eq(
            'Private practitioner must select at least one petitioner to represent',
          );
        });
      });
    });
    it('prevents a private practitioner from self-associating with case if they did not file an entry of appearance with filers', () => {
      cy.get('@docketNumber').then(docketNumber => {
        // add self to case and get the request /users/:userId/case/:docketNumber
        loginAsPrivatePractitioner();
        cy.intercept('PUT', `**/users/*/case/${docketNumber}`).as(
          'associateCase',
        );
        cy.get('@petitionerName').then(petitionerName => {
          associatePrivatePractitionerOnCase(docketNumber, petitionerName);
        });
        cy.wait('@associateCase').its('response.statusCode').should('eq', 200);

        // replay the request as a different practitioner who has not filed an entry of appearance
        cy.intercept('GET', '**/users').as('getUser');
        loginAsPrivatePractitioner('privatePractitioner2@example.com');
        cy.wait('@getUser').then(({ request, response: userResponse }) => {
          expect(userResponse!.body.email).to.eq(
            'privatePractitioner2@example.com',
          );

          replayAssociateCaseRequest({}, request.headers.authorization).then(
            response => {
              expect(response.status).to.eq(403);
              expect(response.body).to.eq(
                'Private practitioner must file an entry of appearance that lists every petitioner they choose to represent',
              );
            },
          );
        });
      });
    });
  });

  describe('IRS Practitioner', () => {
    it('prevents an irs practitioner from self-associating with case if case is sealed', () => {
      cy.get('@docketNumber').then(docketNumber => {
        loginAsIrsPractitioner();
        cy.intercept('PUT', `**/users/*/case/${docketNumber}`).as(
          'associateCase',
        );
        associateIrsPractitionerOnCase(docketNumber);
        cy.wait('@associateCase').its('response.statusCode').should('eq', 200);

        // docketClerk removes irsPractitioner and seals the case
        removeIrsPractitionerFromCase(docketNumber);
        goToCase(docketNumber);
        cy.get('[data-testid="tab-case-information"]').click();
        cy.get('[data-testid="seal-case-button"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.get('.usa-alert--success').contains('Case sealed');

        replayAssociateCaseRequest().then(response => {
          expect(response.status).to.eq(403);
          expect(response.body).to.eq(
            'Cannot self associate with a sealed case',
          );
        });
      });
    });
    it('prevents an irs practitioner from self-associating with case if they did not file an Entry of Appearance and are not the first irs practitioner to be assigned to the case', () => {
      cy.get('@docketNumber').then(docketNumber => {
        loginAsIrsPractitioner();
        cy.intercept('PUT', `**/users/*/case/${docketNumber}`).as(
          'associateCase',
        );
        associateIrsPractitionerOnCase(docketNumber);
        cy.wait('@associateCase').its('response.statusCode').should('eq', 200);

        cy.intercept('GET', '**/users').as('getUser');
        loginAsIrsPractitioner1();
        cy.wait('@getUser').then(({ request, response: userResponse }) => {
          expect(userResponse!.body.email).to.eq(
            'irspractitioner1@example.com',
          );

          replayAssociateCaseRequest({}, request.headers.authorization).then(
            response => {
              expect(response.status).to.eq(403);
              expect(response.body).to.eq(
                'IRS practitioner must file an entry of appearance to be associated with the case',
              );
            },
          );
        });
      });
    });
  });
});
