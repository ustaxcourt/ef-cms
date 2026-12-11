import {
  createMessage,
  enterSubject,
  fillOutMessageField,
  selectChambers,
  selectRecipient,
  selectSection,
  sendMessage,
} from '../../local-only/support/pages/document-qc';
import { goToCase } from '../caseDetail/go-to-case';

export type MessageRecipient = {
  section: string;
  chambers?: string;
  recipient: string;
};

/**
 * Sends a message on the given case as the currently logged-in court user.
 * Set attachDocumentAtIndex to attach the document at that position in the
 * document list (1 is the first document).
 */
export function sendMessageOnCase({
  attachDocumentAtIndex,
  docketNumber,
  subject,
  to,
}: {
  attachDocumentAtIndex?: number;
  docketNumber: string;
  subject: string;
  to: MessageRecipient;
}): void {
  goToCase(docketNumber);
  createMessage();
  selectSection(to.section);
  if (to.chambers) {
    selectChambers(to.chambers);
  }
  selectRecipient(to.recipient);
  enterSubject(subject);
  fillOutMessageField();
  if (attachDocumentAtIndex) {
    // Option 0 is "- Select -"
    cy.get('[data-testid="select-document"]').select(attachDocumentAtIndex);
  }
  cy.intercept('POST', '**/messages').as('createMessage');
  sendMessage();
  cy.wait('@createMessage');
  cy.get('[data-testid="success-alert"]').should('exist');
}

/**
 * Completes the message with the given subject from the current user's
 * My Messages inbox.
 */
export function completeMessageFromMyInbox(subject: string): void {
  cy.visit('/messages/my/inbox');
  cy.contains('tr', subject).find('input[type="checkbox"]').check();
  cy.get('[data-testid="message-batch-mark-as-complete"]').click();
  cy.get('[data-testid="message-detail-success-alert"]').should('exist');
}
