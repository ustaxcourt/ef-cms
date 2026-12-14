import { loginAsPetitioner } from '../../../../helpers/authentication/login-as-helpers';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';

type CreateCaseRequestBody = {
  attachmentToPetitionFileIds: string[];
  corporateDisclosureFileId?: string;
  petitionFileId: string;
  stinFileId: string;
};

describe('Petitioner creates petition with existing file id', () => {
  // Set once in before(): Cypress clears the browser between tests, so these
  // are plain variables, not aliases.
  let firstFilingBody: CreateCaseRequestBody;
  let createCaseUrl: string;
  let petitioner2Authorization: string;

  before(() => {
    loginAsPetitioner();
    cy.intercept('POST', '**/cases').as('postCase');

    externalUserCreatesElectronicCase();

    cy.wait('@postCase').then(({ request }) => {
      firstFilingBody = request.body;
      createCaseUrl = request.url;

      expect(
        firstFilingBody.attachmentToPetitionFileIds,
      ).to.have.length.greaterThan(0);
    });

    // petitioner2's token comes from the dashboard's case list request,
    // which the app sends right after login.
    cy.intercept('GET', '**/cases').as('petitioner2Cases');
    loginAsPetitioner('petitioner2@example.com');
    cy.wait('@petitioner2Cases').then(({ request }) => {
      petitioner2Authorization = request.headers.authorization as string;
    });
  });

  /**
   * Replays petitioner1's filing as petitioner2 with every file id fresh
   * except the reused ones, so a rejection can only come from those.
   */
  function replayFilingReusing(reused: Partial<CreateCaseRequestBody>) {
    cy.request({
      body: {
        ...firstFilingBody,
        attachmentToPetitionFileIds: [crypto.randomUUID()],
        corporateDisclosureFileId: undefined,
        petitionFileId: crypto.randomUUID(),
        stinFileId: crypto.randomUUID(),
        ...reused,
      },
      failOnStatusCode: false,
      headers: { Authorization: petitioner2Authorization },
      method: 'POST',
      url: createCaseUrl,
    }).then(response => {
      expect(response.status).to.equal(400);
      // The API returns the error message as the body, not as body.message.
      expect(JSON.stringify(response.body)).to.contain(
        'One or more supplied document ids are already in use',
      );
    });
  }

  it('should reject a petition reusing an existing petitionFileId', () => {
    replayFilingReusing({ petitionFileId: firstFilingBody.petitionFileId });
  });

  it('should reject a petition reusing an existing stinFileId', () => {
    replayFilingReusing({ stinFileId: firstFilingBody.stinFileId });
  });

  it('should reject a petition reusing an existing corporateDisclosureFileId', () => {
    // The first filing has no corporate disclosure statement, so reuse the
    // petition's id, which is equally already in use.
    replayFilingReusing({
      corporateDisclosureFileId: firstFilingBody.petitionFileId,
    });
  });

  it('should reject a petition reusing an existing attachmentToPetitionFileIds entry', () => {
    replayFilingReusing({
      attachmentToPetitionFileIds: [
        firstFilingBody.attachmentToPetitionFileIds[0],
      ],
    });
  });
});
