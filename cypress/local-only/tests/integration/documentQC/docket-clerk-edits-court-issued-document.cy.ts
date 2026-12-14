import { loginAsDocketClerk } from 'cypress/helpers/authentication/login-as-helpers';
import { createAndServePaperPetition } from 'cypress/helpers/fileAPetition/create-and-serve-paper-petition';
import { uploadCourtIssuedDocumentAndEditViaDocumentQC } from '../../../support/pages/document-qc';

describe('Docket clerk edits a court issued document', function () {
  it('upload a court issued document, click on the in progress link, and navigate to the correct page', () => {
    createAndServePaperPetition().then(({ docketNumber }) => {
      loginAsDocketClerk();
      uploadCourtIssuedDocumentAndEditViaDocumentQC(docketNumber);
    });
  });
});
