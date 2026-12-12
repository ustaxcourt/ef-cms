import {
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
} from './helpers';
import { petitionsClerkServesPetitionFromDocumentViewOperation } from './journey/petitionsClerkServesPetitionFromDocumentView';
import { practitionerUpdatesAddressOperation } from './journey/practitionerUpdatesAddress';
import { practitionerViewsCaseDetailNoticeOfChangeOfAddressOperation } from './journey/practitionerViewsCaseDetailNoticeOfChangeOfAddress';

describe('Modify Practitioner Contact Information', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('updates practitioner contact information and checks both test-owned cases', async () => {
    cerebralTest.createdDocketNumbers = [];

    await loginAsOperation(cerebralTest, 'privatePractitioner2@example.com');
    const caseToServe = await uploadPetition(
      cerebralTest,
      {},
      'privatePractitioner2@example.com',
    );
    expect(caseToServe.docketNumber).toBeDefined();
    cerebralTest.docketNumber = caseToServe.docketNumber;
    cerebralTest.createdDocketNumbers.push(caseToServe.docketNumber);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkServesPetitionFromDocumentViewOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'privatePractitioner2@example.com');
    const caseNotServed = await uploadPetition(
      cerebralTest,
      {},
      'privatePractitioner2@example.com',
    );
    expect(caseNotServed.docketNumber).toBeDefined();
    cerebralTest.docketNumber = caseNotServed.docketNumber;
    cerebralTest.createdDocketNumbers.push(caseNotServed.docketNumber);

    await refreshElasticsearchIndex();
    await loginAsOperation(cerebralTest, 'privatePractitioner2@example.com');
    await practitionerUpdatesAddressOperation(cerebralTest);

    await practitionerViewsCaseDetailNoticeOfChangeOfAddressOperation(
      cerebralTest,
      0,
      true,
    );
    await practitionerViewsCaseDetailNoticeOfChangeOfAddressOperation(
      cerebralTest,
      1,
      false,
    );
  }, 600000);
});
