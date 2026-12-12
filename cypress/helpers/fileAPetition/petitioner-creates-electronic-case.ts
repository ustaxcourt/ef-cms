import { PROCEDURE_TYPES_MAP } from '../../../shared/src/business/entities/EntityConstants';
import { attachSamplePdfFile } from '../file/upload-file';
import { faker } from '@faker-js/faker';
import type {
  CypressElectronicCaseOptions,
  ElectronicCaseVariant,
} from '../cypressTasks/postgres/electronicCaseFixtures';

type ElectronicCaseWrapperOptions = {
  filerEmail?: string;
  primaryFilerName?: string;
  preferredTrialCity?: string;
  secondaryFilerName?: string;
  useUI?: boolean;
};

const createElectronicCaseDirectly = (
  variant: ElectronicCaseVariant,
  options: ElectronicCaseWrapperOptions,
  navigateToCase: boolean,
): Cypress.Chainable<string> => {
  const taskOptions: CypressElectronicCaseOptions = {
    filerEmail: options.filerEmail ?? 'petitioner1@example.com',
    primaryFilerName: options.primaryFilerName ?? faker.person.firstName(),
    preferredTrialCity: options.preferredTrialCity ?? 'Mobile, Alabama',
    secondaryFilerName: options.secondaryFilerName,
    variant,
  };

  return cy
    .task<string>('createCypressElectronicCase', taskOptions)
    .then(docketNumber => {
      if (navigateToCase) {
        cy.visit(`/case-detail/${docketNumber}`);
        return cy
          .get('[data-testid="case-status"]')
          .should('be.visible')
          .then(() => docketNumber);
      }

      cy.visit('/');
      return cy
        .get('[data-testid="case-list-table"]')
        .should('be.visible')
        .then(() => docketNumber);
    });
};

const SLOW_CI_TIMEOUT = 120000;

export function externalUserCreatesElectronicCase(
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function externalUserCreatesElectronicCase(
  primaryFilerName?: string,
  preferredTrialCity?: string,
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function externalUserCreatesElectronicCase(
  optionsOrName: string | ElectronicCaseWrapperOptions = {},
  preferredTrialCity?: string,
  options: ElectronicCaseWrapperOptions = {},
): Cypress.Chainable<string> {
  const resolvedOptions =
    typeof optionsOrName === 'string'
      ? {
          ...options,
          primaryFilerName: optionsOrName,
          preferredTrialCity,
        }
      : optionsOrName;

  if (resolvedOptions.useUI) {
    return externalUserCreatesElectronicCaseViaUI(
      resolvedOptions.primaryFilerName,
      resolvedOptions.preferredTrialCity,
    );
  }

  return createElectronicCaseDirectly('individual', resolvedOptions, false);
}

export function externalUserCreatesElectronicCaseViaUI(
  primaryFilerName: string = faker.person.firstName(),
  preferredTrialCity: string = 'Mobile, Alabama',
): Cypress.Chainable<string> {
  cy.get('[data-testid="file-a-petition"]').click();
  cy.get('[data-testid="go-to-step-1"]').click();

  cy.get('[data-testid="filing-type-0"]').click();
  cy.get('[data-testid="contact-primary-name"]').type(primaryFilerName);
  cy.get('[data-testid="contactPrimary.address1"]').type('111 South West St.');
  cy.get('[data-testid="contactPrimary.city"]').type('Orlando');
  cy.get('[data-testid="contactPrimary.state"]').select('AL');
  cy.get('[data-testid="contactPrimary.postalCode"]').type('12345');
  cy.get('[data-testid="contactPrimary-placeOfLegalResidence"]').select('AL');
  cy.get('[data-testid="contact-primary-phone"]').type('1111111111');
  cy.get('[data-testid="step-1-next-button"]').click();

  cy.get('[data-testid="petition-reason--1"]').type('First reason goes here');
  cy.get('[data-testid="petition-fact--1"]').type('First fact goes here');
  cy.get('[data-testid="step-2-next-button"]').click();

  cy.get('[data-testid="irs-notice-Yes"]').click();
  cy.get('[data-testid="case-type-select"]').select('Notice of Deficiency');
  attachSamplePdfFile('irs-notice-upload-0');
  cy.get('[data-testid="redaction-acknowledgement-label"]').click();
  cy.get('[data-testid="step-3-next-button"]').click();

  cy.get(
    `[data-testid="procedure-type-${PROCEDURE_TYPES_MAP.regular}-radio"]`,
  ).click();
  cy.get('[data-testid="preferred-trial-city"]').select(preferredTrialCity);
  cy.get('[data-testid="step-4-next-button"]').click();

  attachSamplePdfFile('stin-file');
  cy.get('[data-testid="step-5-next-button"]').click();

  cy.get('[data-testid="atp-preview-button"]').should('exist');
  cy.get('[data-testid="stin-preview-button"]').should('exist');

  cy.get('[data-testid="step-6-next-button"]').click();

  return cy
    .get('[data-testid="case-link-docket-number"]', {
      timeout: SLOW_CI_TIMEOUT,
    })
    .should('be.visible')
    .invoke('text')
    .then(docketNumberWithSuffix => {
      cy.intercept('GET', '**/cases').as('getDashboardCasesAfterFiling');
      cy.get('[data-testid="button-back-to-dashboard"]').click();
      cy.wait('@getDashboardCasesAfterFiling');
      cy.get('[data-testid="case-list-table"]').should('be.visible');
      cy.get('[data-testid="petition-welcome-text"]').should('not.exist');
      return cy.wrap<string>(docketNumberWithSuffix);
    });
}

export function petitionerCreatesElectronicCaseWithDeceasedSpouseViaUI(
  primaryFilerName: string = faker.person.firstName(),
  secondaryFilerName: string = faker.person.firstName(),
): Cypress.Chainable<string> {
  cy.get('[data-testid="file-a-petition"]').click();
  cy.get('[data-testid="go-to-step-1"]').click();

  cy.get('[data-testid="filing-type-1"]').click();
  cy.get('[data-testid="is-spouse-deceased-0"]').click();
  cy.get('[data-testid="contact-primary-name"]').type(primaryFilerName);
  cy.get('[data-testid="contact-secondary-name"]').type(secondaryFilerName);
  cy.get('[data-testid="contactSecondary-in-care-of"]').type('in care of');
  cy.get('[data-testid="contactPrimary.address1"]').type('111 South West St.');
  cy.get('[data-testid="contactPrimary.city"]').type('Orlando');
  cy.get('[data-testid="contactPrimary.state"]').select('AL');
  cy.get('[data-testid="contactPrimary.postalCode"]').type('12345');
  cy.get('[data-testid="contact-primary-phone"]').type('1111111111');
  cy.get('[data-testid="step-1-next-button"]').click();

  cy.get('[data-testid="petition-reason--1"]').type('First reason goes here');
  cy.get('[data-testid="petition-fact--1"]').type('First fact goes here');
  cy.get('[data-testid="step-2-next-button"]').click();

  cy.get('[data-testid="irs-notice-Yes"]').click();
  cy.get('[data-testid="case-type-select"]').select('Notice of Deficiency');
  attachSamplePdfFile('irs-notice-upload-0');
  cy.get('[data-testid="redaction-acknowledgement-label"]').click();
  cy.get('[data-testid="step-3-next-button"]').click();

  cy.get(
    `[data-testid="procedure-type-${PROCEDURE_TYPES_MAP.regular}-radio"]`,
  ).click();
  cy.get('[data-testid="preferred-trial-city"]').select('Mobile, Alabama');
  cy.get('[data-testid="step-4-next-button"]').click();

  attachSamplePdfFile('stin-file');
  cy.get('[data-testid="step-5-next-button"]').click();

  cy.get('[data-testid="atp-preview-button"]').should('exist');
  cy.get('[data-testid="stin-preview-button"]').should('exist');

  cy.get('[data-testid="step-6-next-button"]').click();

  return cy
    .get('[data-testid="case-link-docket-number"]', {
      timeout: SLOW_CI_TIMEOUT,
    })
    .invoke('text')
    .then(docketNumberWithSuffix => {
      cy.get('[data-testid="case-link"]').click();
      return cy.wrap<string>(docketNumberWithSuffix);
    });
}

export function petitionerCreatesElectronicCaseWithSpouseViaUI(
  primaryFilerName: string = faker.person.firstName(),
  secondaryFilerName: string = faker.person.firstName(),
): Cypress.Chainable<string> {
  cy.get('[data-testid="file-a-petition"]').click();
  cy.get('[data-testid="go-to-step-1"]').click();

  cy.get('[data-testid="filing-type-1"]').click();
  cy.get('[data-testid="is-spouse-deceased-1"]').click();
  cy.get('[data-testid="have-spouse-consent-label"]').click();
  cy.get('[data-testid="contact-primary-name"]').type(primaryFilerName);
  cy.get('[data-testid="contact-secondary-name"]').type(secondaryFilerName);
  cy.get('[data-testid="contactPrimary.address1"]').type('111 South West St.');
  cy.get('[data-testid="contactPrimary.city"]').type('Orlando');
  cy.get('[data-testid="contactPrimary.state"]').select('AL');
  cy.get('[data-testid="contactPrimary.postalCode"]').type('12345');
  cy.get('[data-testid="contact-primary-phone"]').type('1111111111');
  cy.get('[data-testid="step-1-next-button"]').click();

  cy.get('[data-testid="petition-reason--1"]').type('First reason goes here');
  cy.get('[data-testid="petition-fact--1"]').type('First fact goes here');
  cy.get('[data-testid="step-2-next-button"]').click();

  cy.get('[data-testid="irs-notice-Yes"]').click();
  cy.get('[data-testid="case-type-select"]').select('Notice of Deficiency');
  attachSamplePdfFile('irs-notice-upload-0');
  cy.get('[data-testid="redaction-acknowledgement-label"]').click();
  cy.get('[data-testid="step-3-next-button"]').click();

  cy.get(
    `[data-testid="procedure-type-${PROCEDURE_TYPES_MAP.regular}-radio"]`,
  ).click();
  cy.get('[data-testid="preferred-trial-city"]').select('Mobile, Alabama');
  cy.get('[data-testid="step-4-next-button"]').click();

  attachSamplePdfFile('stin-file');
  cy.get('[data-testid="step-5-next-button"]').click();

  cy.get('[data-testid="atp-preview-button"]').should('exist');
  cy.get('[data-testid="stin-preview-button"]').should('exist');

  cy.get('[data-testid="step-6-next-button"]').click();

  return cy
    .get('[data-testid="case-link-docket-number"]', {
      timeout: SLOW_CI_TIMEOUT,
    })
    .invoke('text')
    .then(docketNumberWithSuffix => {
      cy.get('[data-testid="case-link"]').click();
      return cy.wrap<string>(docketNumberWithSuffix);
    });
}

export function externalUserCreatesElectronicCaseWithSpouseDifferentAddressViaUI(
  primaryFilerName: string = faker.person.firstName(),
  secondaryFilerName: string = faker.person.firstName(),
): Cypress.Chainable<string> {
  cy.get('[data-testid="file-a-petition"]').click();
  cy.get('[data-testid="go-to-step-1"]').click();

  cy.get('[data-testid="filing-type-1"]').click();
  cy.get('[data-testid="is-spouse-deceased-1"]').click();
  cy.get(
    '[data-testid="have-spouse-consent-label"], [data-testid="contact-secondary-name"]',
  )
    .should($fields => {
      expect($fields.filter(':visible').length).to.be.greaterThan(0);
    })
    .then($fields => {
      if (
        $fields
          .filter('[data-testid="have-spouse-consent-label"]')
          .filter(':visible').length
      ) {
        cy.get('[data-testid="have-spouse-consent-label"]').click();
      }
    });
  cy.get('[data-testid="contact-primary-name"]').type(primaryFilerName);
  cy.get('[data-testid="contact-secondary-name"]').type(secondaryFilerName);
  cy.get('[data-testid="contactPrimary.address1"]').type('111 South West St.');
  cy.get('[data-testid="contactPrimary.city"]').type('Orlando');
  cy.get('[data-testid="contactPrimary.state"]').select('AL');
  cy.get('[data-testid="contactPrimary.postalCode"]').type('12345');
  cy.get('[data-testid="contact-primary-phone"]').type('1111111111');
  cy.get('[data-testid="use-same-address-above-label"]').click();
  cy.get('[data-testid="contactSecondary.address1"]').type(
    '222 North East St.',
  );
  cy.get('[data-testid="contactSecondary.city"]').type('Richmond');
  cy.get('[data-testid="contactSecondary.state"]').select('VA');
  cy.get('[data-testid="contactSecondary.postalCode"]').type('23456');
  cy.get('[data-testid="step-1-next-button"]').click();

  cy.get('[data-testid="petition-reason--1"]').type('First reason goes here');
  cy.get('[data-testid="petition-fact--1"]').type('First fact goes here');
  cy.get('[data-testid="step-2-next-button"]').click();

  cy.get('[data-testid="irs-notice-Yes"]').click();
  cy.get('[data-testid="case-type-select"]').select('Notice of Deficiency');
  attachSamplePdfFile('irs-notice-upload-0');
  cy.get('[data-testid="redaction-acknowledgement-label"]').click();
  cy.get('[data-testid="step-3-next-button"]').click();

  cy.get(
    `[data-testid="procedure-type-${PROCEDURE_TYPES_MAP.regular}-radio"]`,
  ).click();
  cy.get('[data-testid="preferred-trial-city"]').select('Mobile, Alabama');
  cy.get('[data-testid="step-4-next-button"]').click();

  attachSamplePdfFile('stin-file');
  cy.get('[data-testid="step-5-next-button"]').click();

  cy.get('[data-testid="atp-preview-button"]').should('exist');
  cy.get('[data-testid="stin-preview-button"]').should('exist');

  cy.get('[data-testid="step-6-next-button"]').click();

  return cy
    .get('[data-testid="case-link-docket-number"]', {
      timeout: SLOW_CI_TIMEOUT,
    })
    .invoke('text')
    .then(docketNumberWithSuffix => {
      cy.get('[data-testid="case-link"]').click();
      return cy.wrap<string>(docketNumberWithSuffix);
    });
}

export function petitionerCreatesElectronicCaseForBusinessViaUI(): Cypress.Chainable<string> {
  cy.get('[data-testid="file-a-petition"]').click();
  cy.get('[data-testid="go-to-step-1"]').click();
  cy.get('[data-testid="filing-type-2"]').click();
  cy.get('[data-testid="business-type-0"]').click();
  cy.get('[data-testid="contact-primary-name"]').type('The Fifth Business');
  cy.get('[data-testid="contactPrimary.address1"]').type('Some Random Street');
  cy.get('[data-testid="contactPrimary.city"]').type('Boulder');
  cy.get('[data-testid="contactPrimary.state"]').select('CO');
  cy.get('[data-testid="contactPrimary.postalCode"]').type('12345');
  cy.get('[data-testid="contact-primary-phone"]').type('123456789');
  attachSamplePdfFile('corporate-disclosure-file');
  cy.get('[data-testid="step-1-next-button"]').click();

  cy.get('[data-testid="upload-a-petition-label"]').click();
  attachSamplePdfFile('petition-file');
  cy.get('[data-testid="petition-redaction-acknowledgement-label"]').click();
  cy.get('[data-testid="step-2-next-button"]').click();

  cy.get('[data-testid="irs-notice-Yes"]').click();
  cy.get('[data-testid="case-type-select"]').select('Deficiency');
  cy.get('[data-testid="irs-notice-tax-year-0"]').type('2020');
  cy.get('[data-testid="city-and-state-issuing-office-0"]').type('Boulder, CO');
  attachSamplePdfFile('irs-notice-upload-0');
  cy.get('[data-testid="redaction-acknowledgement-label"]').click();
  cy.get('[data-testid="step-3-next-button"]').click();

  cy.get('[data-testid="preferred-trial-city"]').select('Mobile, Alabama');
  cy.get('[data-testid="step-4-next-button"]').click();

  attachSamplePdfFile('stin-file');
  cy.get('[data-testid="step-5-next-button"]').click();

  cy.get('[data-testid="stin-preview-button"]').should('exist');
  cy.get('[data-testid="petition-preview-button"]').should('exist');
  cy.get('[data-testid="atp-preview-button"]').should('exist');
  cy.get('[data-testid="step-6-next-button"]').click();

  return cy
    .get('[data-testid="case-link-docket-number"]', {
      timeout: SLOW_CI_TIMEOUT,
    })
    .invoke('text')
    .then(docketNumberWithSuffix => {
      cy.get('[data-testid="button-back-to-dashboard"]').click();
      return cy.wrap<string>(docketNumberWithSuffix);
    });
}

export function petitionerAttemptsToUploadCorruptPdf(): void {
  cy.get('[data-testid="file-a-petition"]').click();
  cy.get('[data-testid="go-to-step-1"]').click();

  cy.get('[data-testid="filing-type-0"]').click();
  cy.get('[data-testid="contact-primary-name"]').type('John the Corrupt');
  cy.get('[data-testid="contactPrimary.address1"]').type('111 South West St.');
  cy.get('[data-testid="contactPrimary.city"]').type('Orlando');
  cy.get('[data-testid="contactPrimary.state"]').select('AL');
  cy.get('[data-testid="contactPrimary.postalCode"]').type('12345');
  cy.get('[data-testid="contactPrimary-placeOfLegalResidence"]').select('AL');
  cy.get('[data-testid="contact-primary-phone"]').type('1111111111');
  cy.get('[data-testid="step-1-next-button"]').click();

  cy.get('[data-testid="petition-reason--1"]').type('First reason goes here');
  cy.get('[data-testid="petition-fact--1"]').type('First fact goes here');
  cy.get('[data-testid="step-2-next-button"]').click();

  cy.get('[data-testid="irs-notice-Yes"]').click();
  cy.get('[data-testid="case-type-select"]').select('Notice of Deficiency');
  attachSamplePdfFile('irs-notice-upload-0');
  cy.get('[data-testid="redaction-acknowledgement-label"]').click();
  cy.get('[data-testid="step-3-next-button"]').click();

  cy.get(
    `[data-testid="procedure-type-${PROCEDURE_TYPES_MAP.regular}-radio"]`,
  ).click();
  cy.get('[data-testid="preferred-trial-city"]').select('Mobile, Alabama');
  cy.get('[data-testid="step-4-next-button"]').click();

  cy.get('[data-testid="stin-file"]').attachFile('corrupt-pdf.pdf');
  cy.get('[data-testid="step-5-next-button"]').click();

  cy.get('[data-testid="atp-preview-button"]').should('exist');
  cy.get('[data-testid="stin-preview-button"]').should('exist');

  cy.get('[data-testid="step-6-next-button"]').click();

  cy.get('[data-testid="modal-dialog"]').should('exist');
  cy.get('[data-testid="modal-dialog-header"]').should(
    'contain.text',
    'Your Request Was Not Completed',
  );
}

const resolveSpouseWrapperOptions = (
  optionsOrName: string | ElectronicCaseWrapperOptions | undefined,
  secondaryFilerName: string | undefined,
  options: ElectronicCaseWrapperOptions,
): ElectronicCaseWrapperOptions =>
  typeof optionsOrName === 'string'
    ? {
        ...options,
        primaryFilerName: optionsOrName,
        secondaryFilerName,
      }
    : (optionsOrName ?? {});

const withSpouseFilerDefaults = (
  options: ElectronicCaseWrapperOptions,
): ElectronicCaseWrapperOptions => ({
  ...options,
  primaryFilerName: options.primaryFilerName ?? faker.person.firstName(),
  secondaryFilerName: options.secondaryFilerName ?? faker.person.firstName(),
});

export function petitionerCreatesElectronicCaseWithDeceasedSpouse(
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function petitionerCreatesElectronicCaseWithDeceasedSpouse(
  primaryFilerName?: string,
  secondaryFilerName?: string,
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function petitionerCreatesElectronicCaseWithDeceasedSpouse(
  optionsOrName: string | ElectronicCaseWrapperOptions = {},
  secondaryFilerName?: string,
  options: ElectronicCaseWrapperOptions = {},
): Cypress.Chainable<string> {
  const resolvedOptions = withSpouseFilerDefaults(
    resolveSpouseWrapperOptions(optionsOrName, secondaryFilerName, options),
  );

  if (resolvedOptions.useUI) {
    return petitionerCreatesElectronicCaseWithDeceasedSpouseViaUI(
      resolvedOptions.primaryFilerName,
      resolvedOptions.secondaryFilerName,
    );
  }

  return createElectronicCaseDirectly('deceasedSpouse', resolvedOptions, false);
}

export function petitionerCreatesElectronicCaseWithSpouse(
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function petitionerCreatesElectronicCaseWithSpouse(
  primaryFilerName?: string,
  secondaryFilerName?: string,
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function petitionerCreatesElectronicCaseWithSpouse(
  optionsOrName: string | ElectronicCaseWrapperOptions = {},
  secondaryFilerName?: string,
  options: ElectronicCaseWrapperOptions = {},
): Cypress.Chainable<string> {
  const resolvedOptions = withSpouseFilerDefaults(
    resolveSpouseWrapperOptions(optionsOrName, secondaryFilerName, options),
  );

  if (resolvedOptions.useUI) {
    return petitionerCreatesElectronicCaseWithSpouseViaUI(
      resolvedOptions.primaryFilerName,
      resolvedOptions.secondaryFilerName,
    );
  }

  return createElectronicCaseDirectly('spouse', resolvedOptions, false);
}

export function externalUserCreatesElectronicCaseWithSpouseDifferentAddress(
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function externalUserCreatesElectronicCaseWithSpouseDifferentAddress(
  primaryFilerName?: string,
  secondaryFilerName?: string,
  options?: ElectronicCaseWrapperOptions,
): Cypress.Chainable<string>;
export function externalUserCreatesElectronicCaseWithSpouseDifferentAddress(
  optionsOrName: string | ElectronicCaseWrapperOptions = {},
  secondaryFilerName?: string,
  options: ElectronicCaseWrapperOptions = {},
): Cypress.Chainable<string> {
  const resolvedOptions = withSpouseFilerDefaults(
    resolveSpouseWrapperOptions(optionsOrName, secondaryFilerName, options),
  );

  if (resolvedOptions.useUI) {
    return externalUserCreatesElectronicCaseWithSpouseDifferentAddressViaUI(
      resolvedOptions.primaryFilerName,
      resolvedOptions.secondaryFilerName,
    );
  }

  return createElectronicCaseDirectly(
    'spouseDifferentAddress',
    resolvedOptions,
    false,
  );
}

export function petitionerCreatesElectronicCaseForBusiness(
  options: ElectronicCaseWrapperOptions = {},
): Cypress.Chainable<string> {
  if (options.useUI) {
    return petitionerCreatesElectronicCaseForBusinessViaUI();
  }

  return createElectronicCaseDirectly('business', options, false);
}
