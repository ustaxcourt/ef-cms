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
import { createTestPaperCase } from '../../../../helpers/fileAPetition/create-test-paper-case';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';

describe('Message Count', () => {
  it("should display the message count on the Chamber's dashboard", () => {
    createTestPaperCase().then(({ docketNumber }) => {
      loginAsDocketClerk();
      goToCase(docketNumber);
      createMessage();
      selectSection('Chambers');
      selectChambers('colvinsChambers');
      selectRecipient("Test Colvin's Chambers");
      enterSubject();
      fillOutMessageField();
      sendMessage();

      retry(() => {
        loginAsColvinChambers();
        return assertExists('[data-testid="header-message-count"]');
      });
    });
  });
});
