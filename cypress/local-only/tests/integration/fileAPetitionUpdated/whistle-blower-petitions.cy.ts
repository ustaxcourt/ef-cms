import { CASE_TYPES_MAP } from '@shared/business/entities/EntityConstants';
import {
  loginAsPetitioner,
  loginAsPetitionsClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { attachFile } from '../../../../helpers/file/upload-file';
import {
  fillBusinessandOtherContact,
  contactInfo,
  fillCaseProcedureInformation,
  fillGeneratePetitionFileInformation,
  fillIrsNoticeInformation,
  fillStinInformation,
  fillPetitionerInformation,
  fillPetitionFileInformation,
  fillIrsNotice,
} from './petition-helper';
import { getCreateACaseButton } from '../../../support/pages/document-qc';
import {
  fillInCreateCaseFromPaperForm,
  postPaperPetition,
} from '../../../support/pages/create-paper-petition';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { Case } from '@shared/business/entities/cases/Case';
import { getCypressEnv } from '../../../../helpers/env/cypressEnvironment';
import { faker } from '@faker-js/faker';
import { checkA11y } from '../../../support/generalCommands/checkA11y';

describe('File a Whistleblower Petition', () => {
  const VALID_FILE = 'sample.pdf';

  it('should seal e-filed whistle blower case and all initial documents without an IRS notice', () => {
    const businessName = faker.company.name();

    loginAsPetitioner();
    cy.visit('/file-a-petition/new');

    cy.get('[data-testid="filing-type-2"]').click();
    cy.get('[data-testid="business-type-0"]').click();
    fillBusinessandOtherContact({
      fillInCareOf: true,
      businessName,
    });
    cy.get('[data-testid="contactPrimary-placeOfLegalResidence"]').select(
      contactInfo.placeOfLegalResidence,
    );
    cy.get('[data-testid="contact-primary-phone"]').type(contactInfo.phone);
    attachFile({
      filePath: VALID_FILE,
      selector: '[data-testid="corporate-disclosure-file"]',
      selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
    });
    cy.get('[data-testid="step-1-next-button"]').click();
    fillGeneratePetitionFileInformation();
    fillIrsNoticeInformation('', CASE_TYPES_MAP.whistleblower, false);
    fillCaseProcedureInformation();
    fillStinInformation(VALID_FILE);
    cy.get('[data-testid="step-6-next-button"]').click();

    cy.get('[data-testid="case-link-docket-number"]')
      .should('be.visible')
      .invoke('text')
      .then(docketNumberWithSuffix => {
        const docketNumber = Case.formatDocketNumber(docketNumberWithSuffix);
        cy.get('[data-testid="case-link"]').click();

        cy.get('span[title="sealed case"]').should('exist');
        cy.get('span[title="sealed case"]')
          .parent()
          .should('contain.text', 'This case is sealed');

        cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
          .parents('tr')
          .find('span[title="Sealed to the public"]')
          .should('exist');

        cy.contains('[data-testid^="docket-entry-eventCode-"]', 'RQT')
          .parents('tr')
          .find('span[title="Sealed to the public"]')
          .should('not.exist');

        cy.contains('[data-testid^="docket-entry-eventCode-"]', 'DISC')
          .parents('tr')
          .find('span[title="Sealed to the public"]')
          .should('exist');

        // should not be able to find case in public search
        const { publicSiteUrl } = getCypressEnv();

        cy.origin(
          publicSiteUrl,
          {
            args: {
              businessName,
              publicSiteUrl,
            },
          },
          ({ businessName: bn, publicSiteUrl: url }) => {
            cy.visit(url);
            cy.get('[data-testid="petitioner-name"]').type(bn);
            cy.get('[data-testid="submit-case-search-by-name-button"]').click();
            cy.get('[data-testid="no-search-results"]').should('exist');
          },
        );

        // checking that case is shown to be sealed in work queues
        cy.visit('/');
        loginAsPetitionsClerk();

        // inbox
        cy.get('[data-testid="document-qc-nav-item"]').click();
        cy.get('[data-testid="switch-to-section-document-qc-button"]').click();
        checkA11y();
        cy.get(`[data-testid="work-item-${docketNumber}"]`)
          .find('span[title="Sealed"]')
          .children()
          .should('not.have.class', 'sealed-hide-lock');
        cy.get(
          `[data-testid="work-item-${docketNumber}"] [data-testid="checkbox-assign-work-item"]`,
        ).click();
        cy.get(
          `[data-testid="work-item-${docketNumber}"] [data-testid="select-work-item"]`,
        ).check();
        cy.get('[data-testid="dropdown-select-assignee"]').select(
          '3805d1ab-18d0-43ec-bafb-654e83405416',
        );
        cy.get('#main-content button.button-switch-box').click();
        checkA11y();
        cy.contains(
          '[data-testid^="message-queue-docket-number-"]',
          docketNumber,
        )
          .parents('tr')
          .find('span[title="Sealed"]')
          .children()
          .should('not.have.class', 'sealed-hide-lock');

        // in progress
        cy.get(
          `[data-testid="work-item-document-link-${docketNumber}"]`,
        ).click();
        cy.get('[data-testid="tab-irs-notice"] span.button-text').click();
        cy.get('[data-testid="has-irs-verified-notice-no"]').click();
        cy.get('[data-testid="hasVerifiedIrsNotice-no-radio"]').check();
        cy.get('[data-testid="submit-case"]').click();
        cy.get('[data-testid="save-case-for-later"]').click();
        cy.get(
          '[data-testid="individual-work-queue-in-progress-button"] span.button-text',
        ).click();
        checkA11y();
        cy.get(`[data-testid="${docketNumber}-qc-item-row"]`)
          .find('span[title="Sealed"]')
          .children()
          .should('not.have.class', 'sealed-hide-lock');
        cy.get('[data-testid="switch-to-section-document-qc-button"]').click();
        cy.get('#section-in-progress-tab span.button-text').click();
        checkA11y();
        cy.get(`[data-testid="${docketNumber}-qc-item-row"]`)
          .find('span[title="Sealed"]')
          .children()
          .should('not.have.class', 'sealed-hide-lock');

        // served
        cy.get(
          `[data-testid="work-item-document-link-${docketNumber}"]`,
        ).click();
        cy.get('[data-testid="serve-case-to-irs"]').click();
        cy.get('[data-testid="modal-confirm"]').click();
        cy.get('#individual-sent-tab span.button-text').click();
        checkA11y();
        cy.get(`[data-testid="section-work-item-outbox-${docketNumber}"]`)
          .find('span[title="Sealed"]')
          .children()
          .should('not.have.class', 'sealed-hide-lock');
        cy.get('[data-testid="switch-to-section-document-qc-button"]').click();
        cy.get('#section-sent-tab span.button-text').click();
        checkA11y();
        cy.get(`[data-testid="work-item-section-outbox-${docketNumber}"]`)
          .find('span[title="Sealed"]')
          .children()
          .should('not.have.class', 'sealed-hide-lock');
      });
  });

  it('should seal e-filed whistle blower case and all initial documents with an IRS notice', () => {
    loginAsPetitioner();
    cy.visit('/file-a-petition/new');

    fillPetitionerInformation();
    fillPetitionFileInformation(VALID_FILE);
    cy.get('[data-testid="irs-notice-Yes"]').click();
    fillIrsNotice(0, VALID_FILE, CASE_TYPES_MAP.whistleblower);
    cy.get('[data-testid="add-another-irs-notice-button"]').click();
    fillIrsNotice(1, VALID_FILE, CASE_TYPES_MAP.deficiency);
    cy.get('[data-testid="redaction-acknowledgement-label"]').click();
    cy.get('[data-testid="step-3-next-button"]').click();
    fillCaseProcedureInformation();
    fillStinInformation(VALID_FILE);
    cy.get('[data-testid="step-6-next-button"]').click();

    cy.get('[data-testid="case-link"]').click();

    cy.get('span[title="sealed case"]').should('exist');
    cy.get('span[title="sealed case"]')
      .parent()
      .should('contain.text', 'This case is sealed');

    cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
      .parents('tr')
      .find('span[title="Sealed to the public"]')
      .should('exist');

    cy.get('[data-testid^="docket-entry-eventCode-"]:contains("ATP")')
      .eq(0)
      .parents('tr')
      .find('span[title="Sealed to the public"]')
      .should('exist');

    cy.get('[data-testid^="docket-entry-eventCode-"]:contains("ATP")')
      .eq(1)
      .parents('tr')
      .find('span[title="Sealed to the public"]')
      .should('exist');
  });

  it('should seal paper filed whistle blower case and all initial documents', () => {
    const businessName = faker.company.name();

    loginAsPetitionsClerk();
    cy.visit('/document-qc');

    getCreateACaseButton().click();

    fillInCreateCaseFromPaperForm(
      {
        testPetitionerName: businessName,
        caseType: CASE_TYPES_MAP.whistleblower,
      },
      {
        attachmentToPetitionFile: 'sample.pdf',
        petitionFile: 'sample.pdf',
        requestForPlaceOfTrialFile: 'sample.pdf',
        stinFile: 'sample.pdf',
        apwFile: 'sample.pdf',
        cdsFile: 'sample.pdf',
      },
    );

    postPaperPetition().then(() => {
      cy.get('[data-testid="case-link"]').click();

      cy.get('span[title="sealed case"]').should('exist');
      cy.get('span[title="sealed case"]')
        .parent()
        .should('contain.text', 'This case is sealed');

      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
        .parents('tr')
        .find('span[title="Sealed to the public"]')
        .should('exist');

      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'ATP')
        .parents('tr')
        .find('span[title="Sealed to the public"]')
        .should('exist');

      cy.get('[data-testid="document-viewer-link-P"]').click();
      cy.get('[data-testid="review-and-serve-petition"]').click();

      cy.get('[data-testid="submit-case"]').click();
      cy.get('[data-testid="serve-case-to-irs"]').click();
      cy.get('[data-testid="modal-confirm"]').click();
      cy.get(
        '[data-testid="done-viewing-paper-petition-receipt-button"]',
      ).click();
      cy.get('#tab-docket-sub-record').click();

      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'APW')
        .parents('tr')
        .find('span[title="Sealed to the public"]')
        .should('exist');

      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'DISC')
        .parents('tr')
        .find('span[title="Sealed to the public"]')
        .should('exist');

      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'RQT')
        .parents('tr')
        .find('span[title="Sealed to the public"]')
        .should('exist');

      // should not be able to find case in public search
      const { publicSiteUrl } = getCypressEnv();

      cy.origin(
        publicSiteUrl,
        {
          args: {
            businessName,
            publicSiteUrl,
          },
        },
        ({ businessName: bn, publicSiteUrl: url }) => {
          cy.visit(url);
          cy.get('[data-testid="petitioner-name"]').type(bn);
          cy.get('[data-testid="submit-case-search-by-name-button"]').click();
          cy.get('[data-testid="no-search-results"]').should('exist');
        },
      );
    });
  });

  it('should let petitions clerk seal cases and docket entries', () => {
    loginAsPetitioner();
    externalUserCreatesElectronicCase().then(docketNumber => {
      loginAsPetitionsClerk();
      goToCase(docketNumber);
      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('[data-testid="seal-case-button"]').click();
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.get('[data-testid="success-alert"]').should(
        'contain.text',
        'Case sealed.',
      );

      cy.get('[data-testid="tab-docket-record"]').click();
      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
        .parents('tr')
        .find('[data-testid^="seal-docket-entry-button-"]')
        .click();
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
        .parents('tr')
        .find('span[title="Sealed to the public"]')
        .should('exist');

      cy.get('[data-testid="tab-docket-record"]').click();
      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
        .parents('tr')
        .find('[data-testid^="seal-docket-entry-button-"]')
        .click();
      cy.get('[data-testid="modal-confirm"]').click();
      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
        .parents('tr')
        .find('span[title="Sealed to the public"]')
        .should('not.exist');

      cy.get('[data-testid="tab-docket-record"]').click();
      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
        .parents('tr')
        .find('[data-testid^="seal-docket-entry-button-"]')
        .click();
      cy.get('#docket-entry-sealed-to-external').click();
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.contains('[data-testid^="docket-entry-eventCode-"]', 'P')
        .parents('tr')
        .find('span[title="Sealed to the public and parties of this case"]')
        .should('exist');

      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('[data-testid="unseal-case-button"]').click();
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.get('[data-testid="success-alert"]').should(
        'contain.text',
        'Case unsealed.',
      );
    });
  });
});
