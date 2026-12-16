import { externalUserSearchesDocketNumber } from '../advancedSearch/external-user-searches-docket-number';
import { selectTypeaheadInput } from '../components/typeAhead/select-typeahead-input';

export function associatePrivatePractitionerOnCase(
  docketNumber: string,
  petitionerName: string,
): void {
  externalUserSearchesDocketNumber(docketNumber);
  cy.get('[data-testid="request-represent-a-party-button"]').click();
  selectTypeaheadInput(
    'case-association-document-type-search',
    'Entry of Appearance',
  );
  cy.get(`[data-testid="filer-${petitionerName}, Petitioner"]`).click();
  cy.get('[data-testid="auto-generation"]').should('exist');
  cy.get('[data-testid="request-access-submit-document"]').click();
  cy.get('[data-testid="entry-of-appearance-pdf-preview"]').should('exist');
  cy.get('[data-testid="submit-represent-a-party-button"]').click();
  cy.get('[data-testid="document-download-link-EA"]').should('exist');
}
