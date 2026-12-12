import {
  prepareDateFromString,
  FORMATS,
} from '@shared/business/utilities/DateHandler';

export const getColumnTextFields = (
  dataTestId: string,
): Cypress.Chainable<JQuery<HTMLElement>> =>
  cy.get(`[data-testid^="${dataTestId}"]`);

export const sortFiledDateColumnAsc = (a: string, b: string) => {
  const dateA = prepareDateFromString(a, FORMATS.MMDDYYYY).toMillis();
  const dateB = prepareDateFromString(b, FORMATS.MMDDYYYY).toMillis();
  return dateA - dateB;
};
