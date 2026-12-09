import {
  loginAsDocketClerk,
  loginAsPetitioner,
} from '../../../../helpers/authentication/login-as-helpers';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { getCypressEnv } from '../../../../helpers/env/cypressEnvironment';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { skipUnlessPaymentPortalIntegrationEnabled } from '../../../../helpers/filingFee/skipUnlessPaymentPortalIntegrationEnabled';

describe('Update Payment Status from Payment Portal', () => {
  before(skipUnlessPaymentPortalIntegrationEnabled);

  beforeEach(() => {
    loginAsPetitioner();
    externalUserCreatesElectronicCase().then(docketNumber => {
      cy.wrap(docketNumber).as('docketNumber');
    });
  });

  it('should update the payment status when set to ach failed', () => {
    cy.get<string>('@docketNumber').then(docketNumber => {
      cy.get(
        `[data-testid="${docketNumber}"] [data-testid="pay-filing-fee-button"]`,
      ).click();
      cy.origin(getCypressEnv().payGovOrigin, () => {
        cy.get(
          'a[data-payment-method="ACH"][data-payment-status="Failed"]',
        ).click();
      });
      cy.get(
        `[data-testid="${docketNumber}"] [data-testid="petition-payment-status"]`,
      ).should('have.text', 'Pending');

      triggerLambdaUntilStatus(docketNumber, 'Pay now');
    });
  });

  it('should update the payment status when set to ach success', () => {
    cy.get<string>('@docketNumber').then(docketNumber => {
      cy.get(
        `[data-testid="${docketNumber}"] [data-testid="pay-filing-fee-button"]`,
      ).click();
      cy.origin(getCypressEnv().payGovOrigin, () => {
        cy.get(
          'a[data-payment-method="ACH"][data-payment-status="Success"]',
        ).click();
      });
      cy.get(
        `[data-testid="${docketNumber}"] [data-testid="petition-payment-status"]`,
      ).should('have.text', 'Pending');

      triggerLambdaUntilStatus(docketNumber, 'Paid');
    });
  });

  it('should override payment status when manually setting it', () => {
    cy.get<string>('@docketNumber').then(docketNumber => {
      cy.get(
        `[data-testid="${docketNumber}"] [data-testid="pay-filing-fee-button"]`,
      ).click();
      cy.origin(getCypressEnv().payGovOrigin, () => {
        cy.get(
          'a[data-payment-method="ACH"][data-payment-status="Failed"]',
        ).click();
      });
      cy.get(
        `[data-testid="${docketNumber}"] [data-testid="petition-payment-status"]`,
      ).should('have.text', 'Pending');

      loginAsDocketClerk();
      goToCase(docketNumber);
      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('[data-testid="edit-case-details-button"]').click();
      cy.get('[data-testid="has-irs-verified-notice-no"]').click();
      cy.get('[data-testid="payment-status-unpaid-radio"]').click();
      cy.get('[data-testid="save-case-details-button"]').click();
      cy.get('[data-testid="filing-fee"]').contains('Not paid');
      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('[data-testid="edit-case-details-button"]').click();
      cy.get('[data-testid="payment-status-pending-radio"]').click();
      cy.get('[data-testid="save-case-details-button"]').click();
      cy.get('[data-testid="filing-fee"]').contains('Pending');

      loginAsPetitioner();
      triggerLambdaUntilStatus(docketNumber, 'Pending', 3);
    });
  });
});

// Runs the Lambda until the case shows the expected status on the dashboard;
// the local pay.gov test server keeps ACH payments pending for about 15 seconds.
const triggerLambdaUntilStatus = (
  docketNumber: string,
  expectedStatus: 'Paid' | 'Pending' | 'Pay now',
  attemptsLeft = 10,
): void => {
  cy.task('triggerUpdatePendingPetitionPaymentsLambda');
  cy.reload();
  cy.get(`[data-testid="${docketNumber}"]`).then($row => {
    const status = $row.find('[data-testid="petition-payment-status"]').text();
    if (status === expectedStatus) return;
    if (attemptsLeft <= 1) {
      throw new Error(
        `${docketNumber} is ${status}, expected ${expectedStatus}`,
      );
    }
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(3000);
    triggerLambdaUntilStatus(docketNumber, expectedStatus, attemptsLeft - 1);
  });
};
