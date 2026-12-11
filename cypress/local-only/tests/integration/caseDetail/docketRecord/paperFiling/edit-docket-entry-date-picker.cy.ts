import { FORMATS, formatNow } from '@shared/business/utilities/DateHandler';
import { loginAsDocketClerk } from 'cypress/helpers/authentication/login-as-helpers';
import { createAndServePaperFiling } from 'cypress/helpers/caseDetail/docketRecord/paperFiling/create-and-serve-paper-filing';
import { createAndServePaperPetition } from 'cypress/helpers/fileAPetition/create-and-serve-paper-petition';
import { selectTypeaheadInput } from '../../../../../../helpers/components/typeAhead/select-typeahead-input';

describe('Edit Docket Entry - Change Doc Type', function () {
  it('should clear service date input when a new doc type is selected', () => {
    loginAsDocketClerk();
    createAndServePaperPetition().then(({ docketNumber }) => {
      loginAsDocketClerk();
      cy.visit(`/case-detail/${docketNumber}`);
      createAndServePaperFiling({
        dateReceived: formatNow(FORMATS.MMDDYYYY),
        documentType: 'Motion for Continuance',
      }).then(({ docketEntryId }) => {
        cy.visit(`/case-detail/${docketNumber}`);
        cy.get(`[data-testid="${docketEntryId}"]`)
          .find('[data-testid^="edit-"]')
          .click();
        selectTypeaheadInput(
          'edit-docket-entry-meta-document-type-search',
          'Certificate of Service',
        );
        cy.get('input#date-of-service-picker').clear();
        cy.get('input#date-of-service-picker').type('01/01/2020');
        cy.get(
          '[data-testid="edit-docket-entry-meta-document-type-search"] .select-react-element__clear-indicator',
        ).click();
        selectTypeaheadInput(
          'edit-docket-entry-meta-document-type-search',
          'Amended Certificate of Service',
        );
        cy.get('[data-testid="date-of-service-picker"]')
          .eq(1)
          .should('have.value', '');
      });
    });
  });
});
