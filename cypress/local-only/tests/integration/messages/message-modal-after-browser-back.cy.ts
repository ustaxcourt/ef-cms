import {
  MessageRecipient,
  sendMessageOnCase,
} from '../../../../helpers/messages/send-message-on-case';
import {
  createMessage,
  selectSection,
} from '../../../support/pages/document-qc';
import { checkA11y } from '../../../support/generalCommands/checkA11y';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';
import {
  loginAsColvin,
  loginAsColvinChambers,
  loginAsDocketClerk,
  loginAsPetitionsClerk1,
} from '../../../../helpers/authentication/login-as-helpers';

type MessageRecipientCase = {
  description: string;
  /** Lands the logged-in recipient on the page listing their messages. */
  goToMessageList: () => void;
  login: () => void;
  /** Selects the link that opens the message with the given subject. */
  messageLink: (subject: string) => Cypress.Chainable<JQuery<HTMLElement>>;
  messageListPath: string;
  to: MessageRecipient;
};

const openRecentMessagesTab = (): void => {
  cy.get('#tabButton-recentMessages').click();
};

const recentMessagesLink = (
  subject: string,
): Cypress.Chainable<JQuery<HTMLElement>> =>
  cy.contains('[data-testid="message-header-link"]', subject);

const recipientCases: MessageRecipientCase[] = [
  {
    description: 'Judge, from the dashboard',
    goToMessageList: openRecentMessagesTab,
    login: loginAsColvin,
    messageLink: recentMessagesLink,
    messageListPath: '/',
    to: {
      chambers: 'colvinsChambers',
      recipient: 'Judge Colvin',
      section: 'Chambers',
    },
  },
  {
    description: 'Chambers, from the dashboard',
    goToMessageList: openRecentMessagesTab,
    login: loginAsColvinChambers,
    messageLink: recentMessagesLink,
    messageListPath: '/',
    to: {
      chambers: 'colvinsChambers',
      recipient: "Test Colvin's Chambers",
      section: 'Chambers',
    },
  },
  {
    description: 'Docket Clerk, from My Messages',
    goToMessageList: () => cy.visit('/messages/my/inbox'),
    login: loginAsDocketClerk,
    messageLink: subject =>
      cy.contains(
        '[data-testid^="messages-individual-inbox-subject-cell-"]',
        subject,
      ),
    messageListPath: '/messages/my/inbox',
    to: {
      recipient: 'Test Docketclerk',
      section: 'docket',
    },
  },
];

describe('Message detail - Forward/Reply modal after browser back navigation', () => {
  recipientCases.forEach(
    ({
      description,
      goToMessageList,
      login,
      messageLink,
      messageListPath,
      to,
    }) => {
      it(`should not show the previous message's Forward or Reply modal on the next message opened (${description})`, () => {
        const timestamp = getCurrentDateTimeInMillis();
        const firstSubject = `Back nav first ${timestamp}`;
        const secondSubject = `Back nav second ${timestamp}`;

        createAndServePaperPetition().then(({ docketNumber }) => {
          loginAsPetitionsClerk1();
          sendMessageOnCase({ docketNumber, subject: firstSubject, to });
          sendMessageOnCase({ docketNumber, subject: secondSubject, to });

          login();
          goToMessageList();

          // Open the first message and start forwarding it
          messageLink(firstSubject).click();
          assertMessageDetailWithoutModal(firstSubject);
          cy.get('#button-forward').click();
          cy.get('[data-testid="confirm-modal-header"]').should(
            'contain.text',
            'Forward Message',
          );

          // Browser back, then open a different message
          cy.go('back');
          cy.location('pathname').should('eq', messageListPath);
          messageLink(secondSubject).click();
          assertMessageDetailWithoutModal(secondSubject);

          // Same flow starting from Reply
          cy.get('#button-reply').click();
          cy.get('[data-testid="confirm-modal-header"]').should(
            'contain.text',
            'Reply to Message',
          );

          cy.go('back');
          cy.location('pathname').should('eq', messageListPath);
          messageLink(firstSubject).click();
          assertMessageDetailWithoutModal(firstSubject);
        });
      });
    },
  );
});

describe('Message detail - attachment preview after browser back navigation', () => {
  recipientCases.forEach(recipientCase => {
    it(`should not show the previous message attachment in the preview when the next message has no attachments (${recipientCase.description})`, () => {
      const timestamp = getCurrentDateTimeInMillis();
      const withAttachmentSubject = `Back nav attachment ${timestamp}`;
      const noAttachmentSubject = `Back nav no attachment ${timestamp}`;
      const otherAttachmentSubject = `Back nav other attachment ${timestamp}`;

      createAndServePaperPetition().then(({ docketNumber }) => {
        loginAsPetitionsClerk1();
        sendMessageOnCase({
          attachDocumentAtIndex: 1,
          docketNumber,
          subject: withAttachmentSubject,
          to: recipientCase.to,
        });
        sendMessageOnCase({
          docketNumber,
          subject: noAttachmentSubject,
          to: recipientCase.to,
        });
        sendMessageOnCase({
          attachDocumentAtIndex: 2,
          docketNumber,
          subject: otherAttachmentSubject,
          to: recipientCase.to,
        });

        recipientCase.login();
        recipientCase.goToMessageList();

        // Open the message with an attachment, then start a reply
        recipientCase.messageLink(withAttachmentSubject).click();
        assertMessageDetailWithoutModal(withAttachmentSubject);
        assertAttachmentPreviewShown();
        cy.get('#button-reply').click();
        cy.get('[data-testid="confirm-modal-header"]').should(
          'contain.text',
          'Reply to Message',
        );

        // Browser back, then open the message with no attachments
        cy.go('back');
        cy.location('pathname').should('eq', recipientCase.messageListPath);
        recipientCase.messageLink(noAttachmentSubject).click();
        assertMessageDetailWithoutModal(noAttachmentSubject);
        cy.get('[data-testid="message-attachments"]').should(
          'contain.text',
          'There are no attachments',
        );
        cy.contains('There are no attachments to preview').should('exist');
        cy.contains('button', 'View Full PDF').should('not.exist');
        cy.get('iframe[title="pdf"]').should('not.exist');
        checkA11y();

        // Forward, browser back, then open the message with an attachment again
        cy.get('#button-forward').click();
        cy.get('[data-testid="confirm-modal-header"]').should(
          'contain.text',
          'Forward Message',
        );
        cy.go('back');
        cy.location('pathname').should('eq', recipientCase.messageListPath);
        // CI does not render the PDF viewer, so check the document URL
        // request in place of the iframe src.
        cy.intercept('GET', '**/case-documents/*/*/document-download-url').as(
          'documentDownloadUrl',
        );
        recipientCase.messageLink(withAttachmentSubject).click();
        assertMessageDetailWithoutModal(withAttachmentSubject);
        assertAttachmentPreviewShown();
        cy.wait('@documentDownloadUrl').then(({ request }) => {
          cy.wrap(documentKeyFromUrl(request.url)).as('firstAttachmentKey', {
            type: 'static',
          });
        });

        // Reply, browser back, then open a message with a different attachment
        // Static aliases keep the first message's values. A query alias
        // runs the query again when it is read.
        activeAttachmentTitle().as('firstAttachmentTitle', { type: 'static' });
        cy.get('#button-reply').click();
        cy.get('[data-testid="confirm-modal-header"]').should(
          'contain.text',
          'Reply to Message',
        );
        cy.go('back');
        cy.location('pathname').should('eq', recipientCase.messageListPath);
        recipientCase.messageLink(otherAttachmentSubject).click();
        assertMessageDetailWithoutModal(otherAttachmentSubject);
        assertAttachmentPreviewShown();
        cy.get<string>('@firstAttachmentTitle').then(firstTitle => {
          activeAttachmentTitle().should('not.eq', firstTitle);
        });
        cy.get<string>('@firstAttachmentKey').then(firstKey => {
          cy.wait('@documentDownloadUrl')
            .its('request.url')
            .then(url => {
              expect(documentKeyFromUrl(url)).not.to.eq(firstKey);
            });
        });
      });
    });
  });
});

describe('Message detail - Forward/Reply modal form state after browser back navigation', () => {
  recipientCases.forEach(recipientCase => {
    it(`should not show the validation errors or the open add document form of the previous message modal (${recipientCase.description})`, () => {
      const timestamp = getCurrentDateTimeInMillis();
      const firstSubject = `Back nav form first ${timestamp}`;
      const secondSubject = `Back nav form second ${timestamp}`;

      createAndServePaperPetition().then(({ docketNumber }) => {
        loginAsPetitionsClerk1();
        [firstSubject, secondSubject].forEach(subject =>
          sendMessageOnCase({
            attachDocumentAtIndex: 1,
            docketNumber,
            subject,
            to: recipientCase.to,
          }),
        );

        recipientCase.login();
        recipientCase.goToMessageList();

        // Forward: open the add document form, send with no message, then go back
        recipientCase.messageLink(firstSubject).click();
        assertMessageDetailWithoutModal(firstSubject);
        cy.get('#button-forward').click();
        leaveMessageModalWithStaleFormState();
        recipientCase.messageLink(secondSubject).click();
        assertMessageDetailWithoutModal(secondSubject);
        cy.get('#button-forward').click();
        assertMessageModalHasNoStaleFormState('Forward Message');

        // Reply: same flow, starting from the second message
        cy.get('[data-testid="confirm-modal-cancel-btn"]').click();
        cy.get('#button-reply').click();
        leaveMessageModalWithStaleFormState();
        recipientCase.messageLink(firstSubject).click();
        assertMessageDetailWithoutModal(firstSubject);
        cy.get('#button-reply').click();
        assertMessageModalHasNoStaleFormState('Reply to Message');

        // Create Message from the case menu after a Reply left with back.
        // The Reply modal is still open with no message, so Send fails.
        cy.get('[data-testid="modal-confirm"]').click();
        cy.get('.usa-error-message').should('exist');
        cy.go('back');
        cy.location('pathname').should('eq', recipientCase.messageListPath);
        recipientCase.messageLink(secondSubject).click();
        assertMessageDetailWithoutModal(secondSubject);
        createMessage();
        cy.get('[data-testid="confirm-modal-header"]').should(
          'contain.text',
          'Create Message',
        );
        selectSection('docket');
        cy.get('.usa-error-message').should('not.exist');
        checkA11y();
      });

      function leaveMessageModalWithStaleFormState(): void {
        cy.contains('button', 'Add More Document(s)').click();
        cy.get('[data-testid="select-document"]').should('exist');
        cy.get('[data-testid="modal-confirm"]').click();
        cy.get('.usa-error-message').should('exist');
        cy.go('back');
        cy.location('pathname').should('eq', recipientCase.messageListPath);
      }
    });
  });
});

function assertMessageModalHasNoStaleFormState(modalTitle: string): void {
  cy.get('[data-testid="confirm-modal-header"]').should(
    'contain.text',
    modalTitle,
  );
  cy.contains('button', 'Add More Document(s)').should('exist');
  cy.get('[data-testid="select-document"]').should('not.exist');
  // Route changes clear the error text, but a stale showValidation flag makes
  // the first edit check the whole form. Edit one field, then look for errors.
  cy.get('#subject').type(' edited');
  cy.get('.usa-error-message').should('not.exist');
  checkA11y();
}

function assertAttachmentPreviewShown(): void {
  cy.get('[data-testid="message-attachments"]')
    .find('button')
    .should('have.length', 1);
  cy.contains('There are no attachments to preview').should('not.exist');
  cy.contains('button', 'View Full PDF').should('exist');
}

function documentKeyFromUrl(url: string): string {
  // The URL ends with /case-documents/{docketNumber}/{key}/document-download-url
  return url.split('?')[0].split('/').slice(-2)[0];
}

function activeAttachmentTitle(): Cypress.Chainable<string> {
  return cy
    .get('[data-testid="message-attachments"] .attachment-viewer-button.active')
    .invoke('text')
    .then(text => text.replace('Not served', '').trim());
}

function assertMessageDetailWithoutModal(subject: string): void {
  cy.location('pathname').should('include', '/message-detail/');
  // Wait for the newly selected message to render before asserting on the
  // modal: during the Interstitial page MessageDetail (and its modals) are
  // not mounted, so "not.exist" would pass vacuously.
  cy.get('[data-testid="message-detail-container"]').should(
    'contain.text',
    subject,
  );
  cy.get('[data-testid="confirm-modal-header"]').should('not.exist');
}
