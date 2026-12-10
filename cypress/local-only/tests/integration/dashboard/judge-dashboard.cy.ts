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
  loginAsColvin,
  loginAsDocketClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { createTestPaperCase } from '../../../../helpers/fileAPetition/create-test-paper-case';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';

describe('Message Count', () => {
  it("should display the message count on the Judge's dashboard", () => {
    createTestPaperCase().then(({ docketNumber }) => {
      loginAsDocketClerk();
      goToCase(docketNumber);
      createMessage();
      selectSection('Chambers');
      selectChambers('colvinsChambers');
      selectRecipient('Judge Colvin');
      enterSubject();
      fillOutMessageField();
      sendMessage();

      retry(() => {
        loginAsColvin();
        return assertExists('[data-testid="header-message-count"]');
      });
    });
  });
});
