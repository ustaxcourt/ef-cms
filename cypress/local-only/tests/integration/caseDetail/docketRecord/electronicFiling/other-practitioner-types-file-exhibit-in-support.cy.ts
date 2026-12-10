import { attachFile } from '../../../../../../helpers/file/upload-file';
import { assertNoticeOfDocketChangeDoesNotExist } from 'cypress/helpers/caseDetail/docketRecord/assert-docket-entry-page-count';
import { checkA11y } from 'cypress/local-only/support/generalCommands/checkA11y';
import { externalUserCreatesElectronicCase } from '../../../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { externalUserSearchesDocketNumber } from '../../../../../../helpers/advancedSearch/external-user-searches-docket-number';
import { goToCase } from '../../../../../../helpers/caseDetail/go-to-case';
import {
  loginAsDocketClerk,
  loginAsDocketClerk1,
  loginAsDojPractitioner,
  loginAsIrsPractitioner,
  loginAsPetitioner,
} from '../../../../../../helpers/authentication/login-as-helpers';
import { petitionsClerkAddsRespondentToCase } from '../../../../../../helpers/caseDetail/caseInformation/petitionsclerk-adds-respondent-to-case';
import { petitionsClerkServesPetition } from '../../../../../../helpers/documentQC/petitionsclerk-serves-petition';
import { selectTypeaheadInput } from '../../../../../../helpers/components/typeAhead/select-typeahead-input';
import { updateCaseStatus } from '../../../../../../helpers/caseDetail/caseInformation/update-case-status';

describe('Respondent-side practitioners file an Exhibit in Support (EXS)', () => {
  it('IRS practitioner files a Motion with an Exhibit in Support after filing their first IRS document', () => {
    loginAsPetitioner();
    externalUserCreatesElectronicCase().then(docketNumber => {
      petitionsClerkServesPetition(docketNumber);

      loginAsIrsPractitioner();
      externalUserSearchesDocketNumber(docketNumber);
      cy.get('[data-testid="button-first-irs-document"]').click();
      selectTypeaheadInput('complete-doc-document-type-search', 'Answer');
      cy.get('[data-testid="submit-document"]').click();
      attachFile({
        filePath: 'sample.pdf',
        selector: '[data-testid="primary-document"]',
        selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
      });
      cy.get('[data-testid="file-document-submit-document"]').click();
      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');
      cy.get('[data-testid="success-alert"]').should('exist');

      loginAsIrsPractitioner();
      externalUserSearchesDocketNumber(docketNumber);
      cy.get('[data-testid="button-file-document"]').click();
      cy.get(
        '.caseItem a[href="https://ustaxcourt.gov/dawson-user-guides/"]',
      ).should('be.visible');
      checkA11y();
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

      cy.get(
        '[data-testid="primaryDocument-what-can-i-include-button"]',
      ).click();
      cy.get(
        '.what-can-i-include a[href="https://ustaxcourt.gov/dawson-user-guides/"]',
      ).should('be.visible');
      checkA11y();
      cy.contains('.what-can-i-include button', 'Close').click();
      cy.get('.what-can-i-include').should('not.exist');

      cy.get('#add-supporting-document-button').click();
      cy.get('#supporting-document-0').select('Exhibit');
      attachFile({
        filePath: 'sample.pdf',
        selector: '[data-testid="supporting-document-file-0"]',
        selectorToAwaitOnSuccess:
          '[data-testid="upload-file-success-supporting-document-file-0"]',
      });
      cy.get('label[for="supportingDocuments-0-attachments"]').click();

      cy.get('[data-testid="party-irs-practitioner-label"]').click();
      cy.get('[data-testid="file-document-submit-document"]').click();

      cy.contains(
        '.usa-label',
        'Exhibit in Support of Motion for Continuance',
      ).should('exist');

      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');
      cy.get('[data-testid="success-alert"]').should('exist');

      cy.get('[data-testid="document-download-link-EXS"]').should(
        'contain',
        'Exhibit in Support of Motion for Continuance',
      );
      cy.contains(
        '#docket-record-table tr',
        'Exhibit in Support of Motion for Continuance',
      )
        .should('contain', '(Attachment(s))')
        .find('[data-testid="docket-entry-filedBy"]')
        .should('contain', 'Resp.');

      cy.get('[data-testid="docket-record-filter"]')
        .filter(':visible')
        .first()
        .select('Exhibits');
      cy.get('[data-testid="document-download-link-EXS"]').should('exist');

      loginAsDocketClerk();
      cy.task<{ docketEntryId: string }[]>(
        'getDocketEntryIdsByDocketNumberAndEventCode',
        { docketNumber, eventCode: 'EXS' },
      ).then((entries: { docketEntryId: string }[]): void => {
        expect(entries).to.have.length(1);
        cy.visit(
          `/case-detail/${docketNumber}/documents/${entries[0].docketEntryId}/edit`,
        );
      });
      cy.get('[data-testid="previous-document-search"] option:selected').should(
        'contain.text',
        'Motion for Continuance',
      );
      checkA11y();
      cy.get('[data-testid="save-and-finish-document-qc"]').click();
      cy.get('[data-testid="success-alert"]').should('contain', 'QC Completed');

      goToCase(docketNumber);
      assertNoticeOfDocketChangeDoesNotExist();
      cy.get('[data-testid="edit-EXS"]').click();
      cy.get('[data-testid="previous-document-search"] option:selected').should(
        'contain.text',
        'Motion for Continuance',
      );
      checkA11y();

      // "Exhibit in Support" is also selectable as the primary e-filed
      // document type for a respondent-side practitioner, associated with
      // a previously docketed filing (Nonstandard A).
      loginAsIrsPractitioner();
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
          const answerOption = Array.from($options).find(opt =>
            opt.textContent?.includes('Answer'),
          );
          const optionText = answerOption?.textContent?.trim() || '';
          cy.get('[data-testid="previous-document-search"]').select(optionText);
        });
      cy.get('[data-testid="submit-document"]').click();
      attachFile({
        filePath: 'sample.pdf',
        selector: '[data-testid="primary-document"]',
        selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
      });
      cy.get('[data-testid="party-irs-practitioner-label"]').click();
      cy.get('[data-testid="file-document-submit-document"]').click();
      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');
      cy.get('[data-testid="success-alert"]').should('exist');

      cy.contains('#docket-record-table tr', 'Exhibit in Support of Answer')
        .should('contain', 'EXS')
        .find('[data-testid="docket-entry-filedBy"]')
        .should('contain', 'Resp.');

      cy.get('[data-testid="header-recent-filings-link"]').click();
      cy.get('[data-testid="recent-filings-page"]').should('be.visible');
      cy.contains('[data-testid="case-number-link"]', docketNumber)
        .closest('tr')
        .should('contain', 'Exhibit in Support of Answer');
    });
  });

  it('DOJ practitioner files a Motion with an Exhibit in Support after being added as counsel on an On Appeal case', () => {
    const BAR_NUMBER = 'WN7777';

    loginAsPetitioner();
    externalUserCreatesElectronicCase().then(docketNumber => {
      petitionsClerkServesPetition(docketNumber);
      petitionsClerkAddsRespondentToCase(docketNumber, BAR_NUMBER);

      loginAsDocketClerk1();
      goToCase(docketNumber);
      updateCaseStatus('On Appeal');

      loginAsDojPractitioner();
      externalUserSearchesDocketNumber(docketNumber);
      cy.get('[data-testid="request-represent-a-party-button"]').click();
      selectTypeaheadInput(
        'case-association-document-type-search',
        'Entry of Appearance',
      );
      cy.get('[data-testid="auto-generation"]').should('exist');
      cy.get('[data-testid="request-access-submit-document"]').click();
      cy.get('[data-testid="entry-of-appearance-pdf-preview"]').should('exist');
      cy.get('[data-testid="submit-represent-a-party-button"]').click();
      cy.get('[data-testid="document-download-link-EA"]').should('exist');

      loginAsDojPractitioner();
      externalUserSearchesDocketNumber(docketNumber);
      cy.get('[data-testid="button-file-document"]').click();
      cy.get(
        '.caseItem a[href="https://ustaxcourt.gov/dawson-user-guides/"]',
      ).should('be.visible');
      checkA11y();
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

      cy.get(
        '[data-testid="primaryDocument-what-can-i-include-button"]',
      ).click();
      cy.get(
        '.what-can-i-include a[href="https://ustaxcourt.gov/dawson-user-guides/"]',
      ).should('be.visible');
      checkA11y();
      cy.contains('.what-can-i-include button', 'Close').click();
      cy.get('.what-can-i-include').should('not.exist');

      cy.get('#add-supporting-document-button').click();
      cy.get('#supporting-document-0').select('Exhibit');
      attachFile({
        filePath: 'sample.pdf',
        selector: '[data-testid="supporting-document-file-0"]',
        selectorToAwaitOnSuccess:
          '[data-testid="upload-file-success-supporting-document-file-0"]',
      });
      cy.get('label[for="supportingDocuments-0-attachments"]').click();

      cy.get('[data-testid="party-irs-practitioner-label"]').click();
      cy.get('[data-testid="file-document-submit-document"]').click();

      cy.contains(
        '.usa-label',
        'Exhibit in Support of Motion for Continuance',
      ).should('exist');

      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');
      cy.get('[data-testid="success-alert"]').should('exist');

      cy.get('[data-testid="document-download-link-EXS"]').should(
        'contain',
        'Exhibit in Support of Motion for Continuance',
      );
      cy.contains(
        '#docket-record-table tr',
        'Exhibit in Support of Motion for Continuance',
      )
        .should('contain', '(Attachment(s))')
        .find('[data-testid="docket-entry-filedBy"]')
        .should('contain', 'Resp.');

      cy.get('[data-testid="docket-record-filter"]')
        .filter(':visible')
        .first()
        .select('Exhibits');
      cy.get('[data-testid="document-download-link-EXS"]').should('exist');

      loginAsDocketClerk();
      cy.task<{ docketEntryId: string }[]>(
        'getDocketEntryIdsByDocketNumberAndEventCode',
        { docketNumber, eventCode: 'EXS' },
      ).then((entries: { docketEntryId: string }[]): void => {
        expect(entries).to.have.length(1);
        cy.visit(
          `/case-detail/${docketNumber}/documents/${entries[0].docketEntryId}/edit`,
        );
      });
      cy.get('[data-testid="previous-document-search"] option:selected').should(
        'contain.text',
        'Motion for Continuance',
      );
      checkA11y();
      cy.get('[data-testid="save-and-finish-document-qc"]').click();
      cy.get('[data-testid="success-alert"]').should('contain', 'QC Completed');

      goToCase(docketNumber);
      assertNoticeOfDocketChangeDoesNotExist();
      cy.get('[data-testid="edit-EXS"]').click();
      cy.get('[data-testid="previous-document-search"] option:selected').should(
        'contain.text',
        'Motion for Continuance',
      );
      checkA11y();

      // "Exhibit in Support" is also selectable as the primary e-filed
      // document type for a respondent-side practitioner, associated with
      // a previously docketed filing (Nonstandard A).
      loginAsDojPractitioner();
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
          const eaOption = Array.from($options).find(opt =>
            opt.textContent?.includes('Entry of Appearance'),
          );
          const optionText = eaOption?.textContent?.trim() || '';
          cy.get('[data-testid="previous-document-search"]').select(optionText);
        });
      cy.get('[data-testid="submit-document"]').click();
      attachFile({
        filePath: 'sample.pdf',
        selector: '[data-testid="primary-document"]',
        selectorToAwaitOnSuccess: '[data-testid^="upload-file-success"]',
      });
      cy.get('[data-testid="party-irs-practitioner-label"]').click();
      cy.get('[data-testid="file-document-submit-document"]').click();
      cy.get('[data-testid="redaction-acknowledgement-label"]').click();
      cy.get('[data-testid="file-document-review-submit-document"]').click();
      cy.get('[data-testid="loading-overlay"]').should('not.exist');
      cy.get('[data-testid="success-alert"]').should('exist');

      cy.contains(
        '#docket-record-table tr',
        'Exhibit in Support of Entry of Appearance',
      )
        .should('contain', 'EXS')
        .find('[data-testid="docket-entry-filedBy"]')
        .should('contain', 'Resp.');

      cy.get('[data-testid="header-recent-filings-link"]').click();
      cy.get('[data-testid="recent-filings-page"]').should('be.visible');
      cy.contains('[data-testid="case-number-link"]', docketNumber)
        .closest('tr')
        .should('contain', 'Exhibit in Support of Entry of Appearance');
    });
  });
});
