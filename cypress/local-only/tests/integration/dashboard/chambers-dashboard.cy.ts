import { assertExists, retry } from '../../../../helpers/retry';
import {
  createMessage,
  enterSubject,
  fillOutMessageField,
  selectChambers,
  selectRecipient,
  selectSection,
  sendMessage,
} from '../../../support/pages/document-qc';
import {
  loginAsColvinChambers,
  loginAsDocketClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';

describe('Chambers dashboard', () => {
  it("should display recent messages and the assigned judge on the Chamber's dashboard", () => {
    const subject = `Chambers dashboard ${getCurrentDateTimeInMillis()}`;

    createAndServePaperPetition().then(({ docketNumber }) => {
      loginAsDocketClerk();
      goToCase(docketNumber);
      createMessage();
      selectSection('Chambers');
      selectChambers('colvinsChambers');
      selectRecipient("Test Colvin's Chambers");
      enterSubject(subject);
      fillOutMessageField();
      sendMessage();

      retry(() => {
        loginAsColvinChambers();
        return assertExists('[data-testid="header-message-count"]');
      });

      cy.contains('[data-testid="message-header-link"]', subject).should(
        'be.visible',
      );
      cy.get('[data-testid="view-all-trial-sessions-button"]').should(
        'have.attr',
        'href',
        '/trial-sessions?judgeId=dabbad00-18d0-43ec-bafb-654e83405416',
      );
    });
  });
});
