import {
  MessageRecipient,
  sendMessageOnCase,
} from '../../../../helpers/messages/send-message-on-case';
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
  it('should not show the previous message attachment in the preview when the next message has no attachments', () => {
    const timestamp = getCurrentDateTimeInMillis();
    const withAttachmentSubject = `Back nav attachment ${timestamp}`;
    const noAttachmentSubject = `Back nav no attachment ${timestamp}`;
    const [judgeCase] = recipientCases;

    createAndServePaperPetition().then(({ docketNumber }) => {
      loginAsPetitionsClerk1();
      sendMessageOnCase({
        attachFirstDocument: true,
        docketNumber,
        subject: withAttachmentSubject,
        to: judgeCase.to,
      });
      sendMessageOnCase({
        docketNumber,
        subject: noAttachmentSubject,
        to: judgeCase.to,
      });

      judgeCase.login();
      judgeCase.goToMessageList();

      // Open the message with an attachment, then start a reply
      judgeCase.messageLink(withAttachmentSubject).click();
      assertMessageDetailWithoutModal(withAttachmentSubject);
      assertAttachmentPreviewShown();
      cy.get('#button-reply').click();
      cy.get('[data-testid="confirm-modal-header"]').should(
        'contain.text',
        'Reply to Message',
      );

      // Browser back, then open the message with no attachments
      cy.go('back');
      cy.location('pathname').should('eq', judgeCase.messageListPath);
      judgeCase.messageLink(noAttachmentSubject).click();
      assertMessageDetailWithoutModal(noAttachmentSubject);
      cy.get('[data-testid="message-attachments"]').should(
        'contain.text',
        'There are no attachments',
      );
      cy.contains('There are no attachments to preview').should('exist');
      cy.contains('button', 'View Full PDF').should('not.exist');
      cy.get('iframe[title="pdf"]').should('not.exist');

      // Forward, browser back, then open the message with an attachment again
      cy.get('#button-forward').click();
      cy.get('[data-testid="confirm-modal-header"]').should(
        'contain.text',
        'Forward Message',
      );
      cy.go('back');
      cy.location('pathname').should('eq', judgeCase.messageListPath);
      judgeCase.messageLink(withAttachmentSubject).click();
      assertMessageDetailWithoutModal(withAttachmentSubject);
      assertAttachmentPreviewShown();
    });
  });
});

function assertAttachmentPreviewShown(): void {
  cy.get('[data-testid="message-attachments"]')
    .find('button')
    .should('have.length', 1);
  cy.contains('There are no attachments to preview').should('not.exist');
  cy.contains('button', 'View Full PDF').should('exist');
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
