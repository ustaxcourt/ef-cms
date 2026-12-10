import { loginAsDocketClerk } from 'cypress/helpers/authentication/login-as-helpers';
import { createTestPaperCase } from 'cypress/helpers/fileAPetition/create-test-paper-case';
import { uploadCourtIssuedDocumentAndEditViaDocumentQC } from '../../../support/pages/document-qc';

describe('Docket clerk edits a court issued document', function () {
  it('upload a court issued document, click on the in progress link, and navigate to the correct page', () => {
    createTestPaperCase().then(({ docketNumber }) => {
      loginAsDocketClerk();
      uploadCourtIssuedDocumentAndEditViaDocumentQC(docketNumber);
    });
  });
});
