import { INITIAL_DOCUMENT_TYPES } from '@shared/business/entities/EntityConstants';
import { attachFile } from '../file/upload-file';
import { loginAsPetitionsClerk1 } from '../authentication/login-as-helpers';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';
import { createTestPaperCase } from './create-test-paper-case';
import type { TestPaperCaseOptions } from './create-test-paper-case';

const SLOW_CI_TIMEOUT = 120000;

const assertOnCaseDetailPage = (docketNumber: string): void => {
  cy.get('[data-testid="docket-number-header"] a', {
    timeout: SLOW_CI_TIMEOUT,
  }).should('have.attr', 'href', `/case-detail/${docketNumber}`);
};

const getDocketNumberAfterPaperPetitionSubmit =
  (): Cypress.Chainable<string> => {
    cy.url({ timeout: SLOW_CI_TIMEOUT }).should(
      'match',
      /\/case-detail\/[^/]+/,
    );

    return cy
      .get('[data-testid="docket-number-header"] a', {
        timeout: SLOW_CI_TIMEOUT,
      })
      .invoke('attr', 'href')
      .then(href => {
        const match = href?.match(/\/case-detail\/([^/]+)/);
        if (!match?.[1]) {
          throw new Error(`Unable to parse docket number from href: ${href}`);
        }
        return match[1];
      });
  };

type PaperPetitionUiOptions = Partial<
  Pick<
    TestPaperCaseOptions,
    | 'yearReceived'
    | 'procedureType'
    | 'trialLocation'
    | 'name'
    | 'includeApwDocument'
    | 'caseType'
  >
> & { useUI: true };

type PaperPetitionDirectOptions = TestPaperCaseOptions & { useUI?: false };

type PaperPetitionResult = {
  docketNumber: string;
  documentsCreated: {
    eventCode: string;
    index: number;
    servedTo: string;
  }[];
  name: string;
};

export function createAndServePaperPetitionViaUI({
  name = 'rick james ' + getCurrentDateTimeInMillis(),
  procedureType = 'Regular',
  trialLocation = 'Birmingham, Alabama',
  yearReceived = '2020',
  includeApwDocument = true,
  caseType = 'CDP (Lien/Levy)',
}: Partial<
  Pick<
    TestPaperCaseOptions,
    | 'yearReceived'
    | 'procedureType'
    | 'trialLocation'
    | 'name'
    | 'includeApwDocument'
    | 'caseType'
  >
> = {}): Cypress.Chainable<PaperPetitionResult> {
  loginAsPetitionsClerk1();
  cy.get('[data-testid="inbox-tab-content"]').should('exist');
  cy.get('[data-testid="document-qc-nav-item"]').click();
  cy.get('[data-testid="start-a-petition"]').click();
  cy.get('#party-type').select('Petitioner');
  cy.get('[data-testid="contact-primary-name"]').clear();
  cy.get('[data-testid="contact-primary-name"]').type(name);
  cy.get('[data-testid="contactPrimary.address1"]').clear();
  cy.get('[data-testid="contactPrimary.address1"]').type('some random street');
  cy.get('[data-testid="contactPrimary.city"]').clear();
  cy.get('[data-testid="contactPrimary.city"]').type('cleveland');
  cy.get('[data-testid="contactPrimary.state"]').select('TN');
  cy.get('[data-testid="contactPrimary.postalCode"]').clear();
  cy.get('[data-testid="contactPrimary.postalCode"]').type('33333');
  cy.get('[data-testid="phone"]').clear();
  cy.get('[data-testid="phone"]').type('n/a');
  cy.get('#tab-case-info > .button-text').click();
  cy.get('#date-received-picker').clear();
  cy.get('#date-received-picker').type(`01/02/${yearReceived}`);
  cy.get('#mailing-date').clear();
  cy.get('#mailing-date').type('01/02/2019');
  cy.get(`[data-testid="procedure-type-${procedureType}-radio"]`).click();
  cy.get('[data-testid="preferred-trial-city"]').select(trialLocation);
  cy.get(
    ':nth-child(9) > .usa-fieldset > :nth-child(3) > .usa-radio__label',
  ).click();
  cy.get('#payment-status-unpaid').check({ force: true });
  cy.get(':nth-child(10) > .usa-checkbox__label').click();
  cy.get('#order-for-filing-fee').check({ force: true });
  cy.get('#order-to-show-cause').check({ force: true });
  cy.get('#order-for-requested-trial-location').check({ force: true });
  cy.get('#order-for-ratification').scrollIntoView();
  cy.get('#order-for-ratification').uncheck({ force: true });
  cy.get('#notice-of-attachments').check({ force: true });
  cy.get('#order-for-amended-petition').check({ force: true });

  cy.get('#tab-irs-notice > .button-text').click();
  cy.get('[data-testid="case-type-select"]').select(caseType);
  cy.get('#upload-mode-upload').click();
  cy.get('#uploadMode').check();
  attachFile({
    filePath: 'sample.pdf',
    selector: '#petitionFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });
  cy.get('#tabButton-requestForPlaceOfTrialFile > .button-text').click();
  cy.get('#scan-mode-radios').click();
  cy.get('#upload-mode-upload').click();
  cy.get('#uploadMode').check();
  attachFile({
    filePath: 'sample.pdf',
    selector: '#requestForPlaceOfTrialFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });

  cy.get('[data-testid="tabButton-stinFile"]').click();
  cy.get('[data-testid="upload-pdf-button"]').click();
  attachFile({
    filePath: 'sample.pdf',
    selector: 'input#stinFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });

  cy.get('[data-testid="tabButton-attachmentToPetitionFile"]').click();
  cy.get('[data-testid="upload-pdf-button"]').click();
  attachFile({
    filePath: 'sample.pdf',
    selector: 'input#attachmentToPetitionFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });
  cy.get('[data-testid="remove-pdf"]');

  cy.get('[data-testid="tabButton-corporateDisclosureFile"]').click();
  cy.get('[data-testid="upload-pdf-button"]').click();
  attachFile({
    filePath: 'sample.pdf',
    selector: 'input#corporateDisclosureFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });

  if (includeApwDocument) {
    // Having this document means creating a pending item and blocking case from trial
    cy.get(
      '[data-testid="tabButton-applicationForWaiverOfFilingFeeFile"]',
    ).click();
    cy.get('[data-testid="upload-pdf-button"]').click();
    attachFile({
      filePath: 'sample.pdf',
      selector: 'input#applicationForWaiverOfFilingFeeFile-file',
      selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
    });
  }

  cy.get('[data-testid="submit-paper-petition"]')
    .should('not.be.disabled')
    .click();
  return getDocketNumberAfterPaperPetitionSubmit().then(docketNumber => {
    cy.get('[data-testid="serve-case-to-irs"]').click();
    cy.get('[data-testid="modal-confirm"]').click();
    cy.get('[data-testid="done-viewing-paper-petition-receipt-button"]', {
      timeout: SLOW_CI_TIMEOUT,
    }).click();
    cy.get('.usa-alert__text').should('have.text', 'Petition served to IRS.');

    cy.get('[data-testid="docket-number-search-input"]').clear();
    cy.get('[data-testid="docket-number-search-input"]').type(docketNumber);
    cy.get('[data-testid="search-docket-number"]').click();
    assertOnCaseDetailPage(docketNumber);

    cy.get('[data-testid="case-status"]').should(
      'have.text',
      'General Docket - Not at Issue',
    );

    const expectedDocuments = [
      { eventCode: 'P', servedTo: 'R', index: 1 },
      { eventCode: 'ATP', servedTo: 'R', index: 2 },
      { eventCode: 'DISC', servedTo: 'R', index: includeApwDocument ? 4 : 3 },
      { eventCode: 'RQT', servedTo: 'R', index: includeApwDocument ? 5 : 4 },
      { eventCode: 'NOTR', servedTo: 'P', index: includeApwDocument ? 6 : 5 },
    ];
    if (includeApwDocument) {
      expectedDocuments.splice(1, 0, {
        eventCode: 'APW',
        servedTo: 'R',
        index: 3,
      });
    }

    expectedDocuments.forEach(({ eventCode, index, servedTo }) => {
      cy.get(`[data-testid="docket-entry-eventCode-${index}"]`).should(
        'have.text',
        eventCode,
      );
      cy.get(`[data-testid="docket-entry-servedPartiesCode-${index}"]`).should(
        'have.text',
        servedTo,
      );
    });

    cy.get('[data-testid="tab-drafts"] > .button-text').click();

    const expectedDescriptions = [
      'Notice of Attachments in the Nature of Evidence',
      'Order',
      'Order',
      'Order to Show Cause',
    ];

    cy.get('[data-testid^="docket-entry-description-"]').should($els => {
      const actualDescriptions = Array.from($els).map(el => el.textContent);

      expect(actualDescriptions).to.have.length(expectedDescriptions.length);

      expectedDescriptions.forEach(expected => {
        const expectedCount = expectedDescriptions.filter(
          desc => desc === expected,
        ).length;
        const actualCount = actualDescriptions.filter(
          desc => desc === expected,
        ).length;
        expect(
          actualCount,
          `Should have ${expectedCount} occurrence(s) of "${expected}"`,
        ).to.equal(expectedCount);
      });
    });

    cy.get('[data-testid="tab-docket-record"]').click();

    return cy.wrap({
      docketNumber,
      documentsCreated: expectedDocuments,
      name,
    });
  });
}

export function createAndServePaperPetition(
  options: PaperPetitionUiOptions,
): Cypress.Chainable<PaperPetitionResult>;
export function createAndServePaperPetition(
  options?: PaperPetitionDirectOptions,
): Cypress.Chainable<PaperPetitionResult>;
export function createAndServePaperPetition(
  options: PaperPetitionUiOptions | PaperPetitionDirectOptions = {},
): Cypress.Chainable<PaperPetitionResult> {
  if ('useUI' in options && options.useUI) {
    const { useUI: _useUI, ...uiOptions } = options;
    return createAndServePaperPetitionViaUI(uiOptions);
  }

  const { useUI: _useUI, ...paperCaseOptions } = options;
  return createTestPaperCase(paperCaseOptions).then(
    ({ docketNumber, name }) => {
      const documentsCreated: PaperPetitionResult['documentsCreated'] = [
        {
          eventCode: INITIAL_DOCUMENT_TYPES.petition.eventCode,
          index: 1,
          servedTo: 'R',
        },
      ];

      if (paperCaseOptions.includeApwDocument ?? true) {
        documentsCreated.push({
          eventCode:
            INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee.eventCode,
          index: 2,
          servedTo: 'R',
        });
      }

      return cy.wrap({ docketNumber, documentsCreated, name });
    },
  );
}

export function createAndServePaperPetitionMyselfAndSpouse(
  {
    primaryContactName = 'John',
    secondaryContactName = 'John Spouse',
  }: Partial<{
    primaryContactName: string;
    secondaryContactName: string;
  }> = {
    primaryContactName: 'John',
    secondaryContactName: 'John Spouse',
  },
): Cypress.Chainable<{
  docketNumber: string;
}> {
  loginAsPetitionsClerk1();
  cy.get('[data-testid="inbox-tab-content"]').should('exist');
  cy.get('[data-testid="document-qc-nav-item"]').click();
  cy.get('[data-testid="start-a-petition"]').click();

  cy.get('#party-type').select('Petitioner & spouse');
  cy.get('[data-testid="contact-primary-name"]').type(primaryContactName);
  cy.get('[data-testid="contactPrimary.address1"]').type('111 South West St.');
  cy.get('[data-testid="contactPrimary.city"]').type('Orlando');
  cy.get('[data-testid="contactPrimary.state"]').select('AK');
  cy.get('[data-testid="contactPrimary.postalCode"]').type('09876');
  cy.get('[data-testid="phone"]').type('3232323232');
  cy.get('[data-testid="contact-secondary-name"]').type(secondaryContactName);
  cy.get('[data-testid="contactSecondary.address1"]').type('address1');
  cy.get('[data-testid="contactSecondary.city"]').type('jackson');
  cy.get('[data-testid="contactSecondary.state"]').select('AL');
  cy.get('[data-testid="contactSecondary.postalCode"]').type('09876');
  cy.get('[data-testid="tab-case-info"] > .button-text').click();

  cy.get('#date-received-picker').type('07/16/2024');
  cy.get('#mailing-date').type('07/16/2024');
  cy.get('[data-testid="preferred-trial-city"]').select('Birmingham, Alabama');
  cy.get('[data-testid="payment-status-paid-radio"]').click();

  cy.get('[data-testid="payment-date-picker"]').eq(1).type('07/16/2024');
  cy.get('#petition-payment-method').type('paid');
  cy.get('[data-testid="tab-irs-notice"] > .button-text').click();
  cy.get('[data-testid="case-type-select"]').select('Deficiency');

  cy.get('#upload-mode-upload').click();
  attachFile({
    filePath: 'sample.pdf',
    selector: '#petitionFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });

  cy.get('#tabButton-requestForPlaceOfTrialFile > .button-text').click();
  cy.get('#upload-mode-upload').click();
  attachFile({
    filePath: 'sample.pdf',
    selector: '#requestForPlaceOfTrialFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });

  cy.get('[data-testid="tabButton-stinFile"]').click();
  cy.get('[data-testid="upload-pdf-button"]').click();
  attachFile({
    filePath: 'sample.pdf',
    selector: 'input#stinFile-file',
    selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
  });

  cy.get('[data-testid="submit-paper-petition"]')
    .should('not.be.disabled')
    .click();

  return getDocketNumberAfterPaperPetitionSubmit().then(docketNumber => {
    cy.get('[data-testid="serve-case-to-irs"]').click();
    cy.get('[data-testid="modal-confirm"]').click();
    cy.get('[data-testid="done-viewing-paper-petition-receipt-button"]', {
      timeout: SLOW_CI_TIMEOUT,
    }).click();

    cy.get('[data-testid="success-alert"]').contains('Petition served to IRS.');

    cy.get('[data-testid="docket-number-search-input"]').clear();
    cy.get('[data-testid="docket-number-search-input"]').type(docketNumber);
    cy.get('[data-testid="search-docket-number"]').click();
    assertOnCaseDetailPage(docketNumber);

    return cy.wrap({ docketNumber });
  });
}
