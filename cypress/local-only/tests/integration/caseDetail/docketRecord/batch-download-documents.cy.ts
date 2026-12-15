import { createAndServePaperPetition } from '../../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { createISODateString } from '../../../../../../shared/src/business/utilities/DateHandler';
import { externalUserCreatesElectronicCase } from '../../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { externalUserSearchesDocketNumber } from '../../../../../helpers/advancedSearch/external-user-searches-docket-number';
import { goToCase } from '../../../../../helpers/caseDetail/go-to-case';
import {
  loginAsAdc,
  loginAsAdmissionsClerk,
  loginAsCaseServicesSupervisor,
  loginAsClerkOfCourt,
  loginAsColvin,
  loginAsColvinChambers,
  loginAsDocketClerk,
  loginAsFloater,
  loginAsGeneral,
  loginAsIrsPractitioner,
  loginAsPetitioner,
  loginAsPetitionsClerk,
  loginAsPrivatePractitioner,
  loginAsReportersOffice,
  loginAsTrialClerk,
} from '../../../../../helpers/authentication/login-as-helpers';
import { petitionsClerkQcsAndServesElectronicCase } from '../../../../../helpers/documentQC/petitions-clerk-qcs-and-serves-electronic-case';

const confirmCountOfDocumentsToDownload = (documentsCreatedCount: number) => {
  const docketEntriesText = `${documentsCreatedCount} ${documentsCreatedCount === 1 ? 'docket entry' : 'docket entries'}`;
  cy.get('[data-testid="download-docket-records-button"]').should(
    'be.disabled',
  );
  cy.get('[data-testid="all-selectable-docket-entries-checkbox"]').check();
  cy.get('[data-testid="download-docket-records-button"]').should('be.enabled');
  cy.get('[data-testid="download-docket-records-button"]').click();
  cy.get('[data-testid="download-docket-entries-modal"]').should('be.visible');
  cy.get('[data-testid="documents-download-count-text"]').should(
    'contain.text',
    `You have selected ${docketEntriesText} to download as a zip file.`,
  );
};

const includePrintableDocketRecord = () => {
  cy.get(
    '[data-testid="include-printable-docket-record-checkbox-checkbox-label"]',
  ).click();
};

const checkFileCounts = ({
  expectedFileCount,
  expectedSealedCount,
  expectedStrickenCount,
  files,
}: {
  expectedFileCount: number;
  expectedSealedCount: number;
  expectedStrickenCount: number;
  files: string[];
}) => {
  const countOfDownloadedFiles = files.length;
  expect(countOfDownloadedFiles).to.equal(expectedFileCount);

  const sealedFilesFound = files.filter((fileName: string) =>
    fileName.includes('sealed'),
  );
  const strickenFilesFound = files.filter((fileName: string) =>
    fileName.includes('STRICKEN_'),
  );

  expect(strickenFilesFound.length).to.equal(expectedStrickenCount);
  expect(sealedFilesFound.length).to.equal(expectedSealedCount);
};

describe('Batch Download Documents', () => {
  beforeEach(() => {
    const downloadPath = Cypress.config('downloadsFolder');
    cy.task('ensureFolderExists', downloadPath);
  });

  afterEach(() => {
    cy.task('deleteAllFilesInFolder', 'cypress/downloads');
  });

  it('allows only internal court users to batch download case documents', () => {
    createAndServePaperPetition({ useUI: true }).then(
      ({ docketNumber, documentsCreated }) => {
        // check for all internal roles
        [
          loginAsAdc,
          loginAsAdmissionsClerk,
          loginAsCaseServicesSupervisor,
          loginAsClerkOfCourt,
          loginAsColvinChambers,
          loginAsDocketClerk,
          loginAsFloater,
          loginAsGeneral,
          loginAsColvin,
          loginAsPetitionsClerk,
          loginAsReportersOffice,
          loginAsTrialClerk,
        ].forEach(loginFunction => {
          loginFunction();
          goToCase(docketNumber);
          confirmCountOfDocumentsToDownload(documentsCreated.length);
          includePrintableDocketRecord();
          cy.get('[data-testid="modal-button-confirm"]').should('exist');
        });

        // check for external roles
        [
          loginAsPrivatePractitioner,
          loginAsPetitioner,
          loginAsIrsPractitioner,
        ].forEach(loginFunction => {
          loginFunction();
          cy.get('[data-testid="download-docket-records-button"]').should(
            'not.exist',
          );
        });
      },
    );
  });

  it('should download all eligible documents that are not stricken with the printable docket record, with all files in a flat directory', () => {
    createAndServePaperPetition({ useUI: true }).then(
      ({ docketNumber, documentsCreated, name }) => {
        const zipName = `${docketNumber}, ${name}.zip`;
        let expectedFileCount = documentsCreated.length;
        const expectedSealedCount = 0;
        const expectedStrickenCount = 0;
        goToCase(docketNumber);
        confirmCountOfDocumentsToDownload(documentsCreated.length);
        includePrintableDocketRecord();
        expectedFileCount++;
        cy.get('[data-testid="modal-button-confirm"]').click();

        cy.readFile(`cypress/downloads/${zipName}`);

        cy.task<string[]>('unzipFile', {
          fileName: zipName,
        }).then(files => {
          checkFileCounts({
            expectedFileCount,
            expectedSealedCount,
            expectedStrickenCount,
            files,
          });
        });
      },
    );
  });

  it('should download all eligible documents with some stricken and some sealed, labeling files and adding sealed docs to sealed directory', () => {
    createAndServePaperPetition({ useUI: true }).then(
      ({ docketNumber, documentsCreated, name }) => {
        const zipName = `${docketNumber}, ${name}.zip`;
        const expectedFileCount = documentsCreated.length;
        let expectedSealedCount = 0;
        let expectedStrickenCount = 0;
        loginAsDocketClerk();
        goToCase(docketNumber);

        // strike documents
        cy.get('[data-testid="edit-ATP"]').click();
        cy.get('[data-testid="tab-action"]').click();
        cy.get('[data-testid="strike-entry"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        expectedStrickenCount++;

        cy.get('[data-testid="edit-APW"]').click();
        cy.get('[data-testid="tab-action"]').click();
        cy.get('[data-testid="strike-entry"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        expectedStrickenCount++;

        // seal documents
        cy.get('[data-testid="seal-docket-entry-button-3"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        expectedSealedCount++;

        cy.get('[data-testid="seal-docket-entry-button-5"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        expectedSealedCount++;

        confirmCountOfDocumentsToDownload(documentsCreated.length);
        cy.get('[data-testid="modal-button-confirm"]').click();

        cy.readFile(`cypress/downloads/${zipName}`);

        cy.task<string[]>('unzipFile', {
          fileName: zipName,
        }).then(files => {
          checkFileCounts({
            expectedFileCount,
            expectedSealedCount,
            expectedStrickenCount,
            files,
          });
        });
      },
    );
  });

  it('should download selected documents, labeling stricken documents and putting everything except the printable docket record into the sealed directory when then the case is sealed', () => {
    createAndServePaperPetition({ useUI: true }).then(
      ({ docketNumber, documentsCreated, name }) => {
        const zipName = `${docketNumber}, ${name}.zip`;
        let expectedFileCount = documentsCreated.length;
        let expectedSealedCount = 0;
        let expectedStrickenCount = 0;
        loginAsDocketClerk();
        goToCase(docketNumber);

        // strike documents
        cy.get('[data-testid="edit-ATP"]').click();
        cy.get('[data-testid="tab-action"]').click();
        cy.get('[data-testid="strike-entry"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        expectedStrickenCount++;

        cy.get('[data-testid="edit-APW"]').click();
        cy.get('[data-testid="tab-action"]').click();
        cy.get('[data-testid="strike-entry"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        expectedStrickenCount++;

        // seal entire case
        cy.get('[data-testid="tab-case-information"]').click();
        cy.get('[data-testid="seal-case-button"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.get('[data-testid="tab-docket-record"] > .button-text').click();
        expectedSealedCount = documentsCreated.length;

        confirmCountOfDocumentsToDownload(documentsCreated.length);
        includePrintableDocketRecord();
        expectedFileCount++;
        cy.get('[data-testid="modal-button-confirm"]').click();

        cy.readFile(`cypress/downloads/${zipName}`);

        cy.task<string[]>('unzipFile', {
          fileName: zipName,
        }).then(files => {
          checkFileCounts({
            expectedFileCount,
            expectedSealedCount,
            expectedStrickenCount,
            files,
          });
        });
      },
    );
  });

  it('should download selected documents filtered by document type', () => {
    createAndServePaperPetition({ useUI: true }).then(
      ({ docketNumber, name }) => {
        const zipName = `${docketNumber}, ${name}.zip`;
        const documentsFilteredByDocumentType = [{ eventCode: 'O' }];
        const expectedFileCount = 1;
        const expectedSealedCount = 0;
        const expectedStrickenCount = 0;
        const today = createISODateString();
        loginAsDocketClerk();
        goToCase(docketNumber);
        cy.get('[data-testid="tab-drafts"] > .button-text').click();
        cy.get('button.attachment-viewer-button')
          .filter((_, el) => {
            return Cypress.$(el).find('*').text().includes('Order');
          })
          .first()
          .click();
        cy.get('#apply-signature').click();
        cy.get('[data-testid="sign-pdf-canvas"]').click();
        cy.get('[data-testid="save-signature-button"]').click();
        cy.get('[data-testid="add-court-issued-docket-entry-button"]').click();
        cy.get('.usa-date-picker__wrapper > [data-testid="date-picker"]').type(
          today,
        );
        cy.get('[data-testid="serve-to-parties-btn"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        cy.get('[data-testid="print-paper-service-done-button"]').click();
        cy.get('[data-testid="docket-record-filter"]')
          .filter(':visible')
          .first()
          .select('Orders');
        confirmCountOfDocumentsToDownload(
          documentsFilteredByDocumentType.length,
        );

        cy.get('[data-testid="modal-button-confirm"]').click();

        cy.readFile(`cypress/downloads/${zipName}`);

        cy.task<string[]>('unzipFile', {
          fileName: zipName,
        }).then(files => {
          checkFileCounts({
            expectedFileCount,
            expectedSealedCount,
            expectedStrickenCount,
            files,
          });
        });
      },
    );
  });

  it('should not show download controls for external users', () => {
    loginAsPetitioner();
    externalUserCreatesElectronicCase().then(docketNumber => {
      petitionsClerkQcsAndServesElectronicCase(docketNumber);
      loginAsPetitioner();
      externalUserSearchesDocketNumber(docketNumber);
      cy.get('[data-testid="download-docket-records-button"]').should(
        'not.exist',
      );
      cy.get('[data-testid="all-selectable-docket-entries-checkbox"]').should(
        'not.exist',
      );
    });
  });
});
