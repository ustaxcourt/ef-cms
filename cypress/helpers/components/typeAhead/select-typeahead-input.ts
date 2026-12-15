const findOptionToSelect = (
  $options: JQuery<HTMLElement>,
  value: string,
): HTMLElement | undefined => {
  const options = Array.from($options);
  const exactMatches = options.filter(opt => opt.textContent === value);

  if (exactMatches.length === 1) {
    return exactMatches[0];
  }

  const containsMatches = options.filter(opt =>
    opt.textContent?.includes(value),
  );
  if (containsMatches.length === 1) {
    return containsMatches[0];
  }

  return options.length === 1 ? options[0] : undefined;
};

export function selectTypeaheadInput(testId: string, value: string): void {
  cy.get(`[data-testid="${testId}"]`).within(() => {
    cy.get('.select-react-element__control').should('be.visible').click();

    cy.get('.select-react-element__input').type(value, {
      force: true,
    });

    cy.get('.select-react-element__option').should($options => {
      expect(
        Boolean(findOptionToSelect($options, value)),
        `typeahead option "${value}"`,
      ).to.equal(true);
    });

    cy.get('.select-react-element__option').then($options => {
      const selectedOption = findOptionToSelect($options, value);

      if (!selectedOption) {
        throw new Error(`Typeahead option "${value}" was not found`);
      }

      const selectedOptionText = selectedOption.textContent;
      cy.get('.select-react-element__option')
        .filter((_index, option) => option.textContent === selectedOptionText)
        .should('have.length', 1)
        .click();
    });
  });
}
