import { loginAsPetitionsClerk } from 'cypress/helpers/authentication/login-as-helpers';
import { checkA11y } from '../../../support/generalCommands/checkA11y';
import { clickAndExpectDownloadedPdfToMatchFixture } from '../../../../helpers/file/expect-downloaded-pdf';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { getCreateACaseButton } from '../../../support/pages/document-qc';
import {
  addPaperPetitionPdf,
  expectPaperPetitionPdfToRemainAfterLeavingTab,
  fillInCreateCaseFromPaperForm,
  postPaperPetition,
  removePaperPetitionPdf,
  replacePaperPetitionPdf,
} from '../../../support/pages/create-paper-petition';

const originalFiles = {
  petitionFile: 'paper-petition/document-1.pdf',
  stinFile: 'paper-petition/document-2.pdf',
  attachmentToPetitionFile: 'paper-petition/document-3.pdf',
  requestForPlaceOfTrialFile: 'paper-petition/document-4.pdf',
};

const petitionTab = '[data-testid="tabButton-Petition"]';
const stinTab = '[data-testid="Statement of Taxpayer Identification"]';
const attachmentTab = '[data-testid="Attachment to Petition"]';
const startCasePetitionTab = '[data-testid="tabButton-petitionFile"]';
const startCaseStinTab = '[data-testid="tabButton-stinFile"]';

describe('Petitions clerk replaces paper petition PDFs before service', () => {
  beforeEach(() => {
    cy.on('uncaught:exception', err => {
      if (err.message.includes('Scanner interface has not been initialized')) {
        return false;
      }
    });
  });

  it('should save the replacement PDFs, show them on review, and serve them', () => {
    loginAsPetitionsClerk();
    cy.visit('/document-qc');
    getCreateACaseButton().click();
    fillInCreateCaseFromPaperForm(undefined, originalFiles);

    cy.get('[data-testid="icon-petitionFile"]').should('be.visible');
    cy.get('[data-testid="icon-stinFile"]').should('be.visible');
    cy.get('[data-testid="icon-attachmentToPetitionFile"]').should(
      'be.visible',
    );
    cy.get('[data-testid="icon-requestForPlaceOfTrialFile"]').should(
      'be.visible',
    );
    checkA11y();

    postPaperPetition().then(({ docketNumber }) => {
      cy.get('[data-testid="petitionFileButton"]').should('be.visible');
      cy.get('[data-testid="stinFileDisplay"]').should('be.visible');
      cy.get('[data-testid="stinFileDisplay"]').should('not.be.enabled');
      cy.get('[data-testid="attachmentToPetitionFileButton"]').should(
        'be.visible',
      );
      cy.get('[data-testid="requestForPlaceOfTrialFileButton"]').should(
        'be.visible',
      );

      cy.get('#attachments-card').find('a').click();
      cy.get('[data-testid="petition-qc-page-heading"]').should('exist');
      cy.get('[data-testid="remove-pdf"]').should('exist');

      replacePaperPetitionPdf({
        filePath: 'paper-petition/document-7.pdf',
        tabSelector: petitionTab,
      });
      cy.get('[data-testid="icon-Petition"]').should('be.visible');
      expectPaperPetitionPdfToRemainAfterLeavingTab({
        awayTabSelector: stinTab,
        tabSelector: petitionTab,
      });
      checkA11y();

      replacePaperPetitionPdf({
        filePath: 'paper-petition/document-8.pdf',
        onConfirmModalOpen: checkA11y,
        tabSelector: stinTab,
      });
      cy.get(
        '[data-testid="icon-Statement of Taxpayer Identification"]',
      ).should('be.visible');
      expectPaperPetitionPdfToRemainAfterLeavingTab({
        awayTabSelector: petitionTab,
        tabSelector: stinTab,
      });
      checkA11y();

      replacePaperPetitionPdf({
        filePath: 'paper-petition/document-9.pdf',
        tabSelector: attachmentTab,
      });
      cy.get('[data-testid="icon-Attachment to Petition"]').should(
        'be.visible',
      );
      expectPaperPetitionPdfToRemainAfterLeavingTab({
        awayTabSelector: stinTab,
        tabSelector: attachmentTab,
      });
      checkA11y();

      cy.get('[data-testid="submit-case"]').click();
      cy.contains('h1', 'Review and Serve Petition').should('exist');
      checkA11y();
      cy.window().then(win => {
        cy.stub(win, 'open').as('windowOpen');
      });

      clickAndExpectDownloadedPdfToMatchFixture({
        click: () => {
          cy.get('[data-testid="petitionFileButton"]').click();
        },
        fixturePath: 'paper-petition/document-7.pdf',
        request: 'download-policy-url',
      });
      clickAndExpectDownloadedPdfToMatchFixture({
        click: () => {
          cy.get('[data-testid="attachmentToPetitionFileButton"]').click();
        },
        fixturePath: 'paper-petition/document-9.pdf',
        request: 'download-policy-url',
      });

      cy.url().then(reviewUrl => {
        cy.visit(`/case-detail/${docketNumber}/petition-qc`);
        cy.get('[data-testid="petition-qc-page-heading"]').should('exist');
        cy.get('[data-testid="remove-pdf"]').should('exist');
        clickAndExpectDownloadedPdfToMatchFixture({
          click: () => {
            cy.get(stinTab).click();
          },
          fixturePath: 'paper-petition/document-8.pdf',
          request: 'document-download-url',
        });
        cy.visit(reviewUrl);
      });
      cy.contains('h1', 'Review and Serve Petition').should('exist');

      cy.get('[data-testid="serve-case-to-irs"]').click();
      cy.get('[data-testid="modal-confirm"]').click();
      cy.get(
        '[data-testid="done-viewing-paper-petition-receipt-button"]',
      ).click();
      cy.get('.usa-alert__text').should('have.text', 'Petition served to IRS.');

      goToCase(docketNumber);
      cy.get('[data-testid="document-viewer-link-P"]').should('be.visible');
      cy.get('[data-testid="document-viewer-link-ATP"]').should('be.visible');
      cy.get('[data-testid="document-viewer-link-RQT"]').should('be.visible');
    });
  });

  it('should clear petition QC validation errors when a required document is re-uploaded', () => {
    const rqtTab = '[data-testid="Request for Place of Trial"]';

    loginAsPetitionsClerk();
    cy.visit('/document-qc');
    getCreateACaseButton().click();
    fillInCreateCaseFromPaperForm(undefined, originalFiles);

    postPaperPetition().then(() => {
      cy.get('#attachments-card').find('a').click();
      cy.get('[data-testid="petition-qc-page-heading"]').should('exist');

      removePaperPetitionPdf({ tabSelector: rqtTab });
      cy.get('[data-testid="error-alert"]').should('not.exist');

      cy.get('[data-testid="submit-case"]').click();
      cy.get('[data-testid="error-alert"]').should('be.visible');
      cy.contains('Upload or scan a Request for Place of Trial (RQT)').should(
        'be.visible',
      );

      addPaperPetitionPdf({
        filePath: 'paper-petition/document-4.pdf',
        tabSelector: rqtTab,
      });
      cy.get('[data-testid="icon-Request for Place of Trial"]').should(
        'be.visible',
      );
      cy.get('[data-testid="error-alert"]').should('not.exist');
      cy.contains('Upload or scan a Request for Place of Trial (RQT)').should(
        'not.exist',
      );

      removePaperPetitionPdf({ tabSelector: rqtTab });
      cy.get('[data-testid="icon-Request for Place of Trial"]').should(
        'not.exist',
      );
      cy.get('[data-testid="error-alert"]').should('not.exist');
      cy.contains('Upload or scan a Request for Place of Trial (RQT)').should(
        'not.exist',
      );

      cy.get('[data-testid="submit-case"]').click();
      cy.get('[data-testid="error-alert"]').should('be.visible');
      cy.contains('Upload or scan a Request for Place of Trial (RQT)').should(
        'be.visible',
      );
      cy.contains('h1', 'Review and Serve Petition').should('not.exist');
    });
  });
  it('should save a STIN added after the original STIN was removed from the case before service', () => {
    loginAsPetitionsClerk();
    cy.visit('/document-qc');
    getCreateACaseButton().click();
    fillInCreateCaseFromPaperForm(undefined, originalFiles);

    postPaperPetition().then(({ docketNumber }) => {
      cy.get('[data-testid="stinFileDisplay"]').should('be.visible');

      cy.get('#attachments-card').find('a').click();
      cy.get('[data-testid="petition-qc-page-heading"]').should('exist');
      removePaperPetitionPdf({ tabSelector: stinTab });
      cy.get('[data-testid="submit-case"]').click();
      cy.contains('h1', 'Review and Serve Petition').should('exist');
      cy.get('[data-testid="stinFileDisplay"]').should('not.exist');

      cy.get('#attachments-card').find('a').click();
      cy.get('[data-testid="petition-qc-page-heading"]').should('exist');
      addPaperPetitionPdf({
        filePath: 'paper-petition/document-8.pdf',
        tabSelector: stinTab,
      });
      cy.get(
        '[data-testid="icon-Statement of Taxpayer Identification"]',
      ).should('be.visible');
      expectPaperPetitionPdfToRemainAfterLeavingTab({
        awayTabSelector: petitionTab,
        tabSelector: stinTab,
      });
      checkA11y();

      cy.get('[data-testid="submit-case"]').click();
      cy.contains('h1', 'Review and Serve Petition').should('exist');
      cy.get('[data-testid="stinFileDisplay"]').should('be.visible');

      cy.visit(`/case-detail/${docketNumber}/petition-qc`);
      cy.get('[data-testid="petition-qc-page-heading"]').should('exist');
      clickAndExpectDownloadedPdfToMatchFixture({
        click: () => {
          cy.get(stinTab).click();
        },
        fixturePath: 'paper-petition/document-8.pdf',
        request: 'document-download-url',
      });
    });
  });

  it('should show the replacement petition PDF on review when the petition is replaced before the case is created', () => {
    loginAsPetitionsClerk();
    cy.visit('/document-qc');
    getCreateACaseButton().click();
    fillInCreateCaseFromPaperForm(undefined, originalFiles);

    cy.get('[data-testid="icon-petitionFile"]').should('be.visible');

    replacePaperPetitionPdf({
      filePath: 'paper-petition/document-7.pdf',
      tabSelector: startCasePetitionTab,
    });
    cy.get('[data-testid="icon-petitionFile"]').should('be.visible');
    expectPaperPetitionPdfToRemainAfterLeavingTab({
      awayTabSelector: startCaseStinTab,
      tabSelector: startCasePetitionTab,
    });
    checkA11y();

    postPaperPetition();
    cy.contains('h1', 'Review and Serve Petition').should('exist');
    cy.window().then(win => {
      cy.stub(win, 'open').as('windowOpen');
    });

    clickAndExpectDownloadedPdfToMatchFixture({
      click: () => {
        cy.get('[data-testid="petitionFileButton"]').click();
      },
      fixturePath: 'paper-petition/document-7.pdf',
      request: 'download-policy-url',
    });
  });
});
