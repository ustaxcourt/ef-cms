import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';

type CreatePaperCaseRequestBody = {
  applicationForWaiverOfFilingFeeFileId?: string;
  attachmentToPetitionFileId?: string;
  corporateDisclosureFileId?: string;
  petitionFileId: string;
  requestForPlaceOfTrialFileId?: string;
  stinFileId?: string;
};

const FILE_ID_FIELDS = [
  'petitionFileId',
  'applicationForWaiverOfFilingFeeFileId',
  'attachmentToPetitionFileId',
  'corporateDisclosureFileId',
  'requestForPlaceOfTrialFileId',
  'stinFileId',
] as const;

describe('Petitions Clerk creates paper case with existing file', () => {
  let firstFilingBody: CreatePaperCaseRequestBody;
  let createPaperCaseUrl: string;
  let petitionsClerkAuthorization: string;

  before(() => {
    cy.intercept('POST', '**/cases/paper').as('postCase');

    createAndServePaperPetition();

    cy.get('@postCase').then(({ request }) => {
      firstFilingBody = request.body;
      createPaperCaseUrl = request.url;
      petitionsClerkAuthorization = request.headers.authorization;

      FILE_ID_FIELDS.forEach(field => {
        expect(firstFilingBody[field], field).to.be.a('string');
      });
    });
  });

  /**
   * Replays the first paper filing with only the given ids reused: the
   * petition gets a fresh id and every other file id is left out, so a
   * rejection can only come from the reused ids.
   */
  function replayFilingReusing(reused: Partial<CreatePaperCaseRequestBody>) {
    cy.request({
      body: {
        ...firstFilingBody,
        applicationForWaiverOfFilingFeeFileId: undefined,
        attachmentToPetitionFileId: undefined,
        corporateDisclosureFileId: undefined,
        petitionFileId: crypto.randomUUID(),
        requestForPlaceOfTrialFileId: undefined,
        stinFileId: undefined,
        ...reused,
      },
      failOnStatusCode: false,
      headers: { Authorization: petitionsClerkAuthorization },
      method: 'POST',
      url: createPaperCaseUrl,
    }).then(response => {
      expect(response.status).to.equal(400);
      expect(JSON.stringify(response.body)).to.contain(
        'One or more supplied document ids are already in use',
      );
    });
  }

  FILE_ID_FIELDS.forEach(field => {
    it(`should reject a paper petition reusing an existing ${field}`, () => {
      replayFilingReusing({ [field]: firstFilingBody[field] });
    });
  });
});
