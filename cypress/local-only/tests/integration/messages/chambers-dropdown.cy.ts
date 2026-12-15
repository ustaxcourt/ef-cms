import {
  createMessage,
  enterSubject,
  fillOutMessageField,
  forwardMessage,
  openCompleteAndSendMessageDialog,
  selectChambers,
  selectRecipient,
  selectSection,
  sendMessage,
} from '../../../support/pages/document-qc';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import {
  loginAsDocketClerk,
  loginAsPetitioner,
} from '../../../../helpers/authentication/login-as-helpers';
import { v4 } from 'uuid';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import { petitionsClerkQcsAndServesElectronicCase } from '../../../../helpers/documentQC/petitions-clerk-qcs-and-serves-electronic-case';
import { petitionerFilesDocumentForDocketClerkQc } from '../../../../helpers/caseDetail/docketRecord/electronicFiling/petitioner-files-and-docket-clerk-completes-document-qc';

describe('BUG: chambers dropdown should be populated in message modals', () => {
  const chambersSection = 'buchsChambers';
  const recipient = 'Judge Buch';

  it('should have nonempty chambers section in create new message modal', () => {
    createAndServePaperPetition().then(({ docketNumber }) => {
      loginAsDocketClerk();
      goToCase(docketNumber);
      createMessage();

      selectSection('Chambers');
      selectChambers(chambersSection);
      selectRecipient(recipient);
    });
  });

  it('should have nonempty chambers sections in forward message modal', () => {
    createAndServePaperPetition().then(({ docketNumber }) => {
      createForwardableMessage(docketNumber).then(messageToForwardSubject => {
        loginAsDocketClerk();
        goToCase(docketNumber);
        forwardMessage(messageToForwardSubject);

        selectSection('Chambers');
        selectChambers(chambersSection);
        selectRecipient(recipient);
      });
    });
  });

  it('should have nonempty chambers sections in docket QC complete and send message modal', () => {
    const primaryFilerName = 'Chambers Dropdown Petitioner';
    loginAsPetitioner();
    externalUserCreatesElectronicCase(primaryFilerName).then(docketNumber => {
      petitionsClerkQcsAndServesElectronicCase(docketNumber);
      petitionerFilesDocumentForDocketClerkQc({
        docketNumber,
        documentType: 'Motion to Dismiss',
        primaryFilerName,
      });
      openCompleteAndSendMessageDialog();

      selectSection('Chambers');
      selectChambers(chambersSection);
      selectRecipient(recipient);
    });
  });
});

const createForwardableMessage = (
  docketNumber: string,
): Cypress.Chainable<string> => {
  const messageToForwardSubject = v4();

  loginAsDocketClerk();
  goToCase(docketNumber);
  createMessage();
  selectSection('Docket');
  selectRecipient('Test Docketclerk');
  enterSubject(messageToForwardSubject);
  fillOutMessageField();
  sendMessage();
  cy.get('[data-testid="success-alert"]').should('exist');

  return cy.wrap(messageToForwardSubject);
};
