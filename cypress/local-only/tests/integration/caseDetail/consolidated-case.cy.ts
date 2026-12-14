import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { loginAsDocketClerk } from 'cypress/helpers/authentication/login-as-helpers';
import { addCaseToGroup } from '../../../../helpers/caseDetail/add-case-to-group';
import { attachFile } from '../../../../helpers/file/upload-file';
import { getCaseDetailTab } from '../../../support/pages/case-detail';

import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { createAndServeConsolidatedGroup } from '../../../../helpers/fileAPetition/create-consolidated-case-group';

describe('Docket clerk views consolidated case', function () {
  it('creates a group directly while preserving separate lead and member years', () => {
    createAndServeConsolidatedGroup({
      includeApwDocument: false,
    }).then(({ leadDocketNumber, memberDocketNumbers }) => {
      expect(leadDocketNumber).to.match(/-19$/);
      expect(memberDocketNumbers).to.have.length(1);
      expect(memberDocketNumbers[0]).to.match(/-23$/);
    });
  });

  it('creates a group through the UI when useUI is true', () => {
    createAndServeConsolidatedGroup({
      includeApwDocument: false,
      useUI: true,
    }).then(({ leadDocketNumber, memberDocketNumbers }) => {
      expect(leadDocketNumber).to.match(/-19$/);
      expect(memberDocketNumbers).to.have.length(1);
      expect(memberDocketNumbers[0]).to.match(/-23$/);
    });
  });

  describe('case detail header', () => {
    let leadDocketNumber: string;
    let memberDocketNumbers: string[];

    beforeEach(() => {
      return createAndServeConsolidatedGroup({ navigateToCase: false }).then(
        ({
          leadDocketNumber: newLeadDocketNumber,
          memberDocketNumbers: newMemberDocketNumbers,
        }) => {
          leadDocketNumber = newLeadDocketNumber;
          memberDocketNumbers = newMemberDocketNumbers;
          loginAsDocketClerk();
          cy.visit(`/case-detail/${leadDocketNumber}`);
        },
      );
    });

    it('should display lead case tag on the lead case in a consolidated group', () => {
      cy.get('#lead-case-tag').should('exist');
    });

    it('should persist the selected sort filter by navigating away from the tab', () => {
      getCaseDetailTab('docket-record').click();
      cy.get('[data-testid="descriptionDisplay-sortable-button"]')
        .find('svg')
        .invoke('attr', 'data-icon')
        .should('equal', 'arrow-right-arrow-left');

      cy.get('[data-testid="descriptionDisplay-sortable-button"]').click();

      cy.get('[data-testid="descriptionDisplay-sortable-button"]')
        .find('svg')
        .invoke('attr', 'data-icon')
        .should('equal', 'arrow-up-long');

      cy.get('#tab-document-view').click();
      cy.get('#tab-docket-sub-record').click();

      cy.get('[data-testid="descriptionDisplay-sortable-button"]')
        .find('svg')
        .invoke('attr', 'data-icon')
        .should('equal', 'arrow-up-long');
    });

    it('should persist the populated consolidated cases in the overview tab when petitioner counsel is added to parties', () => {
      getCaseDetailTab('case-information').click();
      getCaseDetailTab('parties').click();
      cy.get('input#practitioner-search-field').clear();
      cy.get('input#practitioner-search-field').type('PT1234');
      cy.get('button#search-for-practitioner').click();
      cy.get('label.usa-checkbox__label').scrollIntoView();
      cy.get('label.usa-checkbox__label').click();
      cy.get('button#modal-button-confirm').click();
      getCaseDetailTab('overview').click();
      cy.contains('a', `${memberDocketNumbers[0]}L`).should('exist');
    });

    it('should persist the populated consolidated cases in the overview tab when respondent counsel is added to parties', () => {
      getCaseDetailTab('case-information').click();
      getCaseDetailTab('parties').click();
      cy.get('button#respondent-counsel').click();
      cy.get('input#respondent-search-field').clear();
      cy.get('input#respondent-search-field').type('RT6789');
      cy.get('button#search-for-respondent').click();
      cy.get('button#modal-button-confirm').click();
      getCaseDetailTab('overview').click();
      cy.contains('a', `${memberDocketNumbers[0]}L`).should('exist');
    });

    it('should persist the populated consolidated cases in the overview tab when correspondence is deleted', () => {
      getCaseDetailTab('case-information').click();
      getCaseDetailTab('correspondence').click();
      cy.get('a#add-correspondence-file').click();

      cy.get('input#upload-description').clear();
      cy.get('input#upload-description').type('temp correspondence');
      cy.get('[data-testid="upload-pdf-button"]').click();
      attachFile({
        filePath: 'sample.pdf',
        selector: 'input#primaryDocumentFile-file',
        selectorToAwaitOnSuccess: '[data-testid="remove-pdf"]',
      });
      cy.get('[data-testid="remove-pdf"]');
      cy.get('button#upload-correspondence').click();
      // delete correspondence
      cy.contains('button', 'Delete').click();
      cy.contains('button', 'Yes, Delete').click();

      getCaseDetailTab('case-information').click();
      // verify Consolidated Cases is not empty
      cy.contains('a', `${memberDocketNumbers[0]}L`).should('exist');
    });
  });

  it('should add a case to a group from the lead case', () => {
    const caseStatus = CASE_STATUS_TYPES.generalDocketReadyForTrial;
    createAndServePaperPetition({
      caseStatus,
      includeApwDocument: false,
    }).then(({ docketNumber: leadDocketNumber }) => {
      createAndServePaperPetition({
        caseStatus,
        includeApwDocument: false,
      }).then(({ docketNumber: memberDocketNumber }) => {
        loginAsDocketClerk();
        cy.visit(`/case-detail/${leadDocketNumber}`);
        addCaseToGroup(memberDocketNumber);

        cy.visit(`/case-detail/${leadDocketNumber}`);
        getCaseDetailTab('case-information').click();
        getCaseDetailTab('overview').click();
        cy.contains('a', `${memberDocketNumber}L`).should('exist');
      });
    });
  });
});
