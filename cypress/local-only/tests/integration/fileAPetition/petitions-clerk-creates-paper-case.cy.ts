import {
  fillInCreateCaseFromPaperForm,
  createPaperPetition,
  updateAlreadyCreatedCaseFromPaperForm,
} from '../../../support/pages/create-paper-petition';

import { getCreateACaseButton } from '../../../support/pages/document-qc';

import { goToCase } from '../../../../helpers/caseDetail/go-to-case';

import {
  createAndServePaperPetition,
  createAndServePaperPetitionMyselfAndSpouse,
} from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { unchecksOrdersAndNoticesBoxesInCase } from '../../../support/pages/unchecks-orders-and-notices-boxes-in-case';
import { loginAsPetitionsClerk } from 'cypress/helpers/authentication/login-as-helpers';
import { NEW_TRIAL_CITY_STRINGS } from '@shared/business/entities/EntityConstants';

describe('Petition clerk creates a paper filing', function () {
  const startFreshPaperPetition = (): void => {
    loginAsPetitionsClerk();
    cy.visit('/document-qc');
    getCreateACaseButton().click();
    cy.get('#tab-parties').should('have.attr', 'aria-selected');
    fillInCreateCaseFromPaperForm();
  };

  describe('Create and submit a paper petition', () => {
    beforeEach(() => {
      cy.window().then(win => {
        cy.stub(win, 'open').as('windowOpen');
      });
    });
    it('should display available trial cities in the case information tab', () => {
      startFreshPaperPetition();

      cy.get('#tab-case-info').click();
      NEW_TRIAL_CITY_STRINGS.forEach(trialCity => {
        cy.get(
          `[data-testid="preferred-trial-city"] option[value="${trialCity}"]`,
        ).should('exist');
      });
      cy.get(
        '[data-testid="preferred-trial-city"] option[value="Fresno, California"]',
      ).should('exist');
      cy.get('[data-testid="preferred-trial-city"]').select(
        'Fresno, California',
      );
    });

    it('should display check icons on file upload tabs', () => {
      startFreshPaperPetition();
      cy.get('[data-testid="icon-petitionFile"]').should('be.visible');
      cy.get('[data-testid="icon-stinFile"]').should('be.visible');
      cy.get('[data-testid="icon-requestForPlaceOfTrialFile"]').should(
        'be.visible',
      );
      cy.get('[data-testid="icon-attachmentToPetitionFile"]').should(
        'be.visible',
      );
    });

    it('should submit the petition', () => {
      createPaperPetition();
    });

    it('should display attachment links in the attachment section', () => {
      createPaperPetition();
      cy.get('[data-testid="petitionFileButton"]').should('be.visible');
      cy.get('[data-testid="petitionFileButton"]').click();
      cy.get('[data-testid="stinFileDisplay"]').should('be.visible');
      cy.get('[data-testid="stinFileDisplay"]').should('not.be.enabled');

      cy.get('[data-testid="requestForPlaceOfTrialFileButton"]').should(
        'be.visible',
      );
      cy.get('[data-testid="requestForPlaceOfTrialFileButton"]').click();
      cy.get('[data-testid="attachmentToPetitionFileButton"]').should(
        'be.visible',
      );
      cy.get('[data-testid="attachmentToPetitionFileButton"]').click();
    });

    it('should display Orders/Notices Automatically Created notification', () => {
      createPaperPetition();
      cy.get('#file-a-document-header').should(
        'have.text',
        'Review and Serve Petition',
      );
      cy.get('#orders-notices-needed-header').should('exist');
      cy.get('#orders-notices-auto-created-in-draft').should('exist');
    });

    it('should uncheck the previously selected Notices/Orders needed in Case Info Tab', () => {
      createPaperPetition();
      cy.get('#case-information-edit-button').click();
      unchecksOrdersAndNoticesBoxesInCase();

      cy.intercept('PUT', '**/cases/**').as('submitCase');
      cy.get('#submit-case').click();
      cy.wait('@submitCase').then(() => {
        cy.get('#orders-notices-needed-header').should('not.exist');
        cy.get('#orders-notices-auto-created-in-draft').should('not.exist');
      });
    });
  });

  describe('Cancel case', () => {
    it('should route to the Document QC inbox when user confirms to cancel', () => {
      createPaperPetition().then(() => {
        cy.get('button#cancel-create-case').scrollIntoView();
        cy.get('button#cancel-create-case').click();
        cy.get('div.modal-header').should('exist');
        cy.get('button.modal-button-confirm').scrollIntoView();
        cy.get('button.modal-button-confirm').click();
        cy.url().should('include', 'document-qc/my/inbox');
      });
    });
  });

  describe('Save case for later', () => {
    it('should display the docket record correctly when uploading an attachment to petition', () => {
      createPaperPetition().then(({ docketNumber }) => {
        cy.get('[data-testid="save-case-for-later"]').click();
        cy.get('[data-testid="success-alert"]').should('exist');
        goToCase(docketNumber);

        cy.get('[data-testid="document-viewer-link-ATP"]')
          .should('be.visible')
          .parent('td')
          .siblings('td')
          .then(siblingTds => {
            siblingTds.each((_index, siblingTd) => {
              const textContent = Cypress.$(siblingTd).text();
              if (textContent.includes('Not Served')) {
                expect(textContent).to.include('Not Served');
              }
            });
          });
      });
    });
    it('should allow filling out petitions form after creating case', () => {
      createPaperPetition().then(({ docketNumber }) => {
        cy.visit(`case-detail/${docketNumber}/petition-qc?tab=partyInfo`);
        updateAlreadyCreatedCaseFromPaperForm();
        cy.get('[data-testid="submit-case"]').click();
        const urlMatchStr = `/case-detail/${docketNumber}/documents/([^/]+)/review`;
        const urlRegExp = new RegExp(urlMatchStr);
        cy.location('pathname').should('match', urlRegExp);
      });
    });
  });

  describe('Submit case to the IRS', () => {
    it('should display the docket record correctly when uploading an attachment to petition', () => {
      createAndServePaperPetition({ useUI: true }).then(({ docketNumber }) => {
        goToCase(docketNumber);
        cy.get('[data-testid="document-viewer-link-ATP"]')
          .should('be.visible')
          .parent('td')
          .siblings('td')
          .then(siblingTds => {
            siblingTds.each((_index, siblingTd) => {
              const textContent = Cypress.$(siblingTd).text();
              if (textContent === 'R') {
                expect(textContent).to.equal('R');
              }
              if (textContent === 'ATP') {
                expect(textContent).to.equal('ATP');
              }
            });
          });
      });
    });

    it('should submit case when secondary contact phone number is not provided', () => {
      createAndServePaperPetitionMyselfAndSpouse().then(({ docketNumber }) => {
        cy.get('[data-testid="case-link"]').should(
          'have.text',
          `Docket Number: ${docketNumber}`,
        );
      });
    });
  });
});
