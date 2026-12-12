import { createAndServePaperPetition } from '../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { externalUserCreatesElectronicCase } from '../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import {
  loginAsPetitioner,
  loginAsPetitionsClerk1,
  loginAsPrivatePractitioner,
} from '../../../helpers/authentication/login-as-helpers';
import { petitionsClerkQcsAndServesElectronicCase } from '../../../helpers/documentQC/petitions-clerk-qcs-and-serves-electronic-case';

describe('users should be able to create cases', () => {
  it('a petitioner should be able to create a case and petitions clerk QCs and serves it', () => {
    loginAsPetitioner();
    externalUserCreatesElectronicCase({ useUI: true }).then(docketNumber => {
      petitionsClerkQcsAndServesElectronicCase(docketNumber);
    });
  });

  it('a practitioner should be able to create a case', () => {
    loginAsPrivatePractitioner();
    externalUserCreatesElectronicCase({ useUI: true });
  });

  it('a petitionsclerk should be able to create and serve a paper case', () => {
    loginAsPetitionsClerk1();
    createAndServePaperPetition({ useUI: true });
  });

  it('a petitions clerk can create and serve a paper case without an APW', () => {
    createAndServePaperPetition({
      includeApwDocument: false,
      useUI: true,
    }).then(() => {
      cy.get('[data-testid="docket-entry-eventCode-2"]').should(
        'have.text',
        'ATP',
      );
    });
  });
});
