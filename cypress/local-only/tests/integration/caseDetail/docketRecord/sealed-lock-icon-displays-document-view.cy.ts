import {
  loginAsDocketClerk,
  loginAsPetitioner,
} from '../../../../../helpers/authentication/login-as-helpers';
import { externalUserSearchesDocketNumber } from '../../../../../helpers/advancedSearch/external-user-searches-docket-number';

import { goToCase } from '../../../../../helpers/caseDetail/go-to-case';
import { createAndServePaperPetition } from '../../../../../helpers/fileAPetition/create-and-serve-paper-petition';

import { selectTypeaheadInput } from '../../../../../helpers/components/typeAhead/select-typeahead-input';
import { petitionsClerkServesPetition } from '../../../../../helpers/documentQC/petitionsclerk-serves-petition';
import { attachFile } from '../../../../../helpers/file/upload-file';
import { externalUserCreatesElectronicCase } from '../../../../../helpers/fileAPetition/petitioner-creates-electronic-case';

describe('Case Deadlines', () => {
  beforeEach(() => {
    Cypress.session.clearCurrentSessionData();
  });

  it('Verify Sealed Icon Shows Up In Document View ', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        loginAsDocketClerk();
        goToCase(docketNumber);
      },
    );
    cy.get('[data-testid="seal-docket-entry-button-1"]').click();
    cy.get('[data-testid="modal-button-confirm"]').click();
    cy.get('#tab-document-view span.button-text').click();

    cy.get(
      '.document-viewer--documents-list button:first-child span[title="Sealed to the public"]',
    ).should('exist');
  });

  it('Verify No Sealed Icon Shows Up In Document View For Non-Sealed ', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        loginAsDocketClerk();
        goToCase(docketNumber);
      },
    );
    cy.get('[data-testid="seal-docket-entry-button-1"]').click();
    cy.get('[data-testid="modal-button-confirm"]').click();
    cy.get('#tab-document-view span.button-text').click();

    cy.get(
      '.document-viewer--documents-list button:nth-child(2) span[title="Sealed to the public"]',
    ).should('not.exist');
  });

  it('Verify Sealed Icon Shows Up In Docket View For Mobile Users ', () => {
    createAndServePaperPetition({ includeApwDocument: false }).then(
      ({ docketNumber }) => {
        loginAsDocketClerk();
        goToCase(docketNumber);
        cy.get('[data-testid="seal-docket-entry-button-1"]').click();
        cy.get('[data-testid="modal-button-confirm"]').click();
        //cy.get('#tab-document-view span.button-text').click();
        goToCase(docketNumber);

        cy.viewport('iphone-x');
      },
    );

    cy.get('span[title="Sealed to the public"]').should('exist');
  });

  it('Verify Sealed Icon + QC Icon Show up in Document View', () => {
    const primaryFilerName = 'Cody';

    loginAsPetitioner();
    externalUserCreatesElectronicCase(primaryFilerName).then(docketNumber => {
      petitionsClerkServesPetition(docketNumber);
      loginAsPetitioner();
      externalUserSearchesDocketNumber(docketNumber);

      cy.get('[data-testid="button-file-document"]').click();
      cy.get('[data-testid="ready-to-file"]').click();

      selectTypeaheadInput(
        'complete-doc-document-type-search',
        'Exhibit in Support',
      );

      cy.get('[data-testid="previous-document-search"]')
        .find('option')
        .then($options => {
          const petitionOption = Array.from($options).find(opt =>
            opt.textContent?.includes('Petition'),
          );
          const optionText = petitionOption?.textContent?.trim() || '';
          cy.get('[data-testid="previous-document-search"]').select(optionText);
        });

      cy.get('[data-testid="submit-document"]').click();
      attachFile({
        filePath: '../../helpers/file/sample.pdf',
        selector: '[data-testid="primary-document"]',
        selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
      });
      cy.get('[data-testid="file-document-submit-document"]').click();
      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');

      cy.get('[data-testid="document-download-link-EXS"]').should(
        'have.text',
        'Exhibit in Support of Petition',
      );

      loginAsDocketClerk();
      goToCase(docketNumber);
    });
    cy.get('[data-testid="seal-docket-entry-button-5"]').click();
    cy.get('[data-testid="modal-button-confirm"]').click();
    cy.get('#tab-document-view span.button-text').click();

    cy.get('span[title="Sealed to the public"]').should('exist');

    cy.get('span[title="Is untouched"]').should('exist');
  });

  // TESTING HOVERTEXT
  it('Verify Sealed Icon + QC Icon hovertext work in Document View', () => {
    const primaryFilerName = 'Cody';

    loginAsPetitioner();
    externalUserCreatesElectronicCase(primaryFilerName).then(docketNumber => {
      petitionsClerkServesPetition(docketNumber);
      loginAsPetitioner();
      externalUserSearchesDocketNumber(docketNumber);

      cy.get('[data-testid="button-file-document"]').click();
      cy.get('[data-testid="ready-to-file"]').click();

      selectTypeaheadInput(
        'complete-doc-document-type-search',
        'Exhibit in Support',
      );

      cy.get('[data-testid="previous-document-search"]')
        .find('option')
        .then($options => {
          const petitionOption = Array.from($options).find(opt =>
            opt.textContent?.includes('Petition'),
          );
          const optionText = petitionOption?.textContent?.trim() || '';
          cy.get('[data-testid="previous-document-search"]').select(optionText);
        });

      cy.get('[data-testid="submit-document"]').click();
      attachFile({
        filePath: '../../helpers/file/sample.pdf',
        selector: '[data-testid="primary-document"]',
        selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
      });
      cy.get('[data-testid="file-document-submit-document"]').click();
      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');

      // Title follows the pattern "Exhibit in Support of [Document Name]"
      cy.get('[data-testid="document-download-link-EXS"]').should(
        'have.text',
        'Exhibit in Support of Petition',
      );

      loginAsDocketClerk();
      goToCase(docketNumber);
    });
    cy.get('[data-testid="seal-docket-entry-button-5"]').click();
    cy.get('[data-testid="modal-button-confirm"]').click();
    cy.get('#tab-document-view span.button-text').click();

    cy.get('span[title="Sealed to the public"]').trigger('mouseover');
    cy.get('span[title="Sealed to the public"]').should(
      'have.attr',
      'title',
      'Sealed to the public',
    );

    cy.get('span[title="Is untouched"]').trigger('mouseover');
    cy.get('span[title="Is untouched"]').should(
      'have.attr',
      'title',
      'Is untouched',
    );
  });
});
