import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { assertDocketEntryPageCount } from '../../../../../../helpers/caseDetail/docketRecord/assert-docket-entry-page-count';
import { attachFile } from '../../../../../../helpers/file/upload-file';
import { createAndServeConsolidatedGroup } from '../../../../../../helpers/fileAPetition/create-consolidated-case-group';
import { externalUserSearchesDocketNumber } from '../../../../../../helpers/advancedSearch/external-user-searches-docket-number';
import { loginAsPrivatePractitioner } from '../../../../../../helpers/authentication/login-as-helpers';
import { selectTypeaheadInput } from '../../../../../../helpers/components/typeAhead/select-typeahead-input';

describe('Private practitioner files an Exhibit in Support across a consolidated group', () => {
  it('should land the Exhibit in Support on every case in the group', () => {
    createAndServeConsolidatedGroup({
      navigateToCase: false,
      caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
      numberOfMemberCases: 1,
      petitionerNames: ['Group Lead Petitioner', 'Group Member Petitioner'],
    }).then(({ leadDocketNumber, memberDocketNumbers }) => {
      const memberDocketNumber = memberDocketNumbers[0];
      if (!memberDocketNumber) {
        throw new Error('Unable to create the member case fixture');
      }
      const leadName = 'Group Lead Petitioner';
      const memberName = 'Group Member Petitioner';

      [
        { docketNumber: leadDocketNumber, name: leadName },
        { docketNumber: memberDocketNumber, name: memberName },
      ].forEach(({ docketNumber, name }) => {
        loginAsPrivatePractitioner();
        externalUserSearchesDocketNumber(docketNumber);
        cy.get('[data-testid="request-represent-a-party-button"]').click();
        selectTypeaheadInput(
          'case-association-document-type-search',
          'Entry of Appearance',
        );
        cy.get(`[data-testid="filer-${name}, Petitioner"]`).click();
        cy.get('[data-testid="auto-generation"]').should('exist');
        cy.get('[data-testid="request-access-submit-document"]').click();
        cy.get('[data-testid="entry-of-appearance-pdf-preview"]').should(
          'exist',
        );
        cy.get('[data-testid="submit-represent-a-party-button"]').click();
        cy.get('[data-testid="document-download-link-EA"]').should('exist');
      });

      loginAsPrivatePractitioner();
      externalUserSearchesDocketNumber(leadDocketNumber);
      cy.get('[data-testid="button-file-document"]').click();
      cy.get('[data-testid="ready-to-file"]').click();
      selectTypeaheadInput(
        'complete-doc-document-type-search',
        'Motion for Continuance',
      );
      cy.get('[data-testid="submit-document"]').click();
      attachFile({
        filePath: 'sample.pdf',
        selector: '[data-testid="primary-document"]',
        selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
      });
      cy.get('[data-testid="primaryDocument-objections-No"]').click();

      cy.get('[data-testid="add-supporting-document-button"]').click();
      cy.get('[data-testid="supporting-document-0"]').select('Exhibit');
      attachFile({
        filePath: 'sample.pdf',
        selector: '[data-testid="supporting-document-file-0"]',
        selectorToAwaitOnSuccess:
          '[data-testid="upload-file-success-supporting-document-file-0"]',
      });
      cy.get('label[for="supportingDocuments-0-attachments"]').click();

      cy.get('[data-testid="consolidated-group-all"]').check({ force: true });
      cy.get(`[data-testid="filingParty-${leadName}, Petitioner"]`).click();

      cy.get('[data-testid="file-document-submit-document"]').click();
      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');
      cy.get('[data-testid="success-alert"]').should('exist');

      [leadDocketNumber, memberDocketNumber].forEach(docketNumber => {
        cy.visit(`/case-detail/${docketNumber}`);
        cy.get('[data-testid="docket-record-table"]').should('exist');
        cy.get('[data-testid="document-download-link-EXS"]').should(
          'contain',
          'Exhibit in Support of Motion for Continuance',
        );
        assertDocketEntryPageCount({ eventCode: 'EXS', expected: '2' });
      });
    });
  });
});
