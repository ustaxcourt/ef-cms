export function goToCase(docketNumber: string): void {
  cy.document().its('readyState').should('eq', 'complete');

  const searchFieldSelector =
    '[data-testid="docket-number-search-input"], [data-testid="docket-search-field"]';

  cy.get(searchFieldSelector)
    .should($searchFields => {
      expect($searchFields.filter(':visible').length).to.be.greaterThan(0);
    })
    .then($searchFields => {
      const visibleSearchFields = $searchFields.filter(':visible');
      const useDocketNumberSearch =
        visibleSearchFields.filter('[data-testid="docket-number-search-input"]')
          .length > 0;
      const searchField = useDocketNumberSearch
        ? '[data-testid="docket-number-search-input"]'
        : '[data-testid="docket-search-field"]';
      const searchButton = useDocketNumberSearch
        ? '[data-testid="search-docket-number"]'
        : '[data-testid="search-by-docket-number"]';

      cy.get(searchField).scrollIntoView();
      cy.get(searchField).clear();
      cy.get(searchField).type(docketNumber);
      cy.get(searchButton).click();
    });

  cy.get('[data-testid="tab-docket-record"]').should('be.visible');
  cy.location('pathname').should('include', docketNumber);
}
