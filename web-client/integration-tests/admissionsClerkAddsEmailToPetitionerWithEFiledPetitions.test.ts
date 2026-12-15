import { SERVICE_INDICATOR_TYPES } from '../../shared/src/business/entities/EntityConstants';
import {
  contactPrimaryFromState,
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
} from './helpers';
import { petitionsClerkCreatesNewCaseOperation } from './journey/petitionsClerkCreatesNewCase';
import { petitionsClerkServesPetitionFromDocumentViewOperation } from './journey/petitionsClerkServesPetitionFromDocumentView';

describe('admissions clerk adds an email to a petitioner who already exists in the system and has a separate efile petition', () => {
  const cerebralTest = setupTest();
  const EMAIL_TO_ADD = 'petitioner3@example.com';

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('adds an existing petitioner email without creating a notice on their original case', async () => {
    await loginAsOperation(cerebralTest, EMAIL_TO_ADD);
    const originalCaseDetail = await uploadPetition(
      cerebralTest,
      undefined,
      EMAIL_TO_ADD,
    );
    expect(originalCaseDetail.docketNumber).toBeDefined();
    const originalDocketNumber = originalCaseDetail.docketNumber;
    cerebralTest.docketNumber = originalDocketNumber;

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkServesPetitionFromDocumentViewOperation(cerebralTest);

    await petitionsClerkCreatesNewCaseOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'admissionsclerk@example.com');
    await refreshElasticsearchIndex();

    let contactPrimary = contactPrimaryFromState(cerebralTest);
    await cerebralTest.runSequence(
      'gotoEditPetitionerInformationInternalSequence',
      {
        contactId: contactPrimary.contactId,
        docketNumber: cerebralTest.docketNumber,
      },
    );

    expect(cerebralTest.getState('currentPage')).toEqual(
      'EditPetitionerInformationInternal',
    );
    expect(cerebralTest.getState('form.updatedEmail')).toBeUndefined();
    expect(cerebralTest.getState('form.confirmEmail')).toBeUndefined();

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.updatedEmail',
      value: EMAIL_TO_ADD,
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.confirmEmail',
      value: EMAIL_TO_ADD,
    });
    await cerebralTest.runSequence('submitEditPetitionerSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});
    expect(cerebralTest.getState('modal.showModal')).toBe(
      'MatchingEmailFoundModal',
    );
    expect(cerebralTest.getState('currentPage')).toEqual(
      'EditPetitionerInformationInternal',
    );

    await cerebralTest.runSequence(
      'submitUpdatePetitionerInformationFromModalSequence',
    );
    expect(cerebralTest.getState('modal.showModal')).toBeUndefined();
    expect(cerebralTest.getState('currentPage')).toEqual('CaseDetailInternal');

    contactPrimary = contactPrimaryFromState(cerebralTest);
    expect(contactPrimary.email).toEqual(EMAIL_TO_ADD);
    expect(contactPrimary.serviceIndicator).toEqual(
      SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
    );

    await refreshElasticsearchIndex();
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: originalDocketNumber,
    });

    expect(cerebralTest.getState('currentPage')).toEqual('CaseDetailInternal');
    contactPrimary = contactPrimaryFromState(cerebralTest);
    expect(contactPrimary.email).toEqual(EMAIL_TO_ADD);
    expect(contactPrimary.serviceIndicator).toEqual(
      SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
    );

    const docketEntries = cerebralTest.getState('caseDetail.docketEntries');
    expect(
      docketEntries.find(({ eventCode }) => eventCode === 'NOCE'),
    ).toBeUndefined();
  }, 600000);
});
