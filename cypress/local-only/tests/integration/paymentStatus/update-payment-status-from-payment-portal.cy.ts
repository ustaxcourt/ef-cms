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

      waitForPaymentToSettle(docketNumber, 'failed');
      triggerLambdaAndExpectStatus(docketNumber, 'Pay now');

      // The failed payment's details are cleared in the database, not just hidden.
      cy.task('getPetitionPaymentColumns', { docketNumber }).should(
        'deep.equal',
        {
          petitionPaymentDate: null,
          petitionPaymentMethod: null,
          petitionPaymentStatus: 'Not paid',
          petitionPaymentTransactionReferenceId: null,
        },
      );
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

      waitForPaymentToSettle(docketNumber, 'success');
      triggerLambdaAndExpectStatus(docketNumber, 'Paid');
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
      // Wait until pay.gov reports the ACH failure, so the Lambda would mark the
      // case not paid if the clerk's override did not take precedence.
      waitForPaymentToSettle(docketNumber, 'failed');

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
      triggerLambdaAndExpectStatus(docketNumber, 'Pending');
    });
  });
});

// Waits until the payment portal reports the case's payment as settled; the
// local pay.gov test server keeps ACH payments pending for about 15 seconds.
const waitForPaymentToSettle = (
  docketNumber: string,
  expectedPaymentStatus: 'success' | 'failed',
): void => {
  cy.task(
    'waitForPetitionPaymentToSettle',
    { docketNumber },
    { timeout: 60000 },
  ).should('equal', expectedPaymentStatus);
};

// Runs the scheduled Lambda once, then checks the dashboard's Filing Fee cell.
const triggerLambdaAndExpectStatus = (
  docketNumber: string,
  expectedText: 'Paid' | 'Pending' | 'Pay now',
): void => {
  cy.task('triggerUpdatePendingPetitionPaymentsLambda');
  cy.reload();
  cy.get(
    `[data-testid="${docketNumber}"] [data-testid="petition-payment-status"]`,
  ).should('have.text', expectedText);
};
