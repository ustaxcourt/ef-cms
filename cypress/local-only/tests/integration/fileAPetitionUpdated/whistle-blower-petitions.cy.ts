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
} from './petition-helper';
import { getCreateACaseButton } from '../../../support/pages/document-qc';
import {
  fillInCreateCaseFromPaperForm,
  postPaperPetition,
} from '../../../support/pages/create-paper-petition';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';

describe('File a Whistleblower Petition', () => {
  const VALID_FILE = 'sample.pdf';

  it('should seal e-filed whistle blower case and all initial documents', () => {
    loginAsPetitioner();
    cy.visit('/file-a-petition/new');

    cy.get('[data-testid="filing-type-2"]').click();
    cy.get('[data-testid="business-type-0"]').click();
    fillBusinessandOtherContact({
      fillInCareOf: true,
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
  });

  it('should seal paper filed whistle blower case and all initial documents', () => {
    loginAsPetitionsClerk();
    cy.visit('/document-qc');

    getCreateACaseButton().click();

    fillInCreateCaseFromPaperForm(
      { caseType: CASE_TYPES_MAP.whistleblower },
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
