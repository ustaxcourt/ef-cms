import {
  contactPrimaryFromState,
  loginAsOperation,
  setupTest,
} from './helpers';
import { faker } from '@faker-js/faker';
import { petitionsClerkCreatesNewCaseOperation } from './journey/petitionsClerkCreatesNewCase';

describe('admissions clerk creates user for case', () => {
  const cerebralTest = setupTest();

  const validEmail = `${faker.internet.username()}_no_error@example.com`;

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('lets an admissions clerk register an unverified email for a test-owned case', async () => {
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkCreatesNewCaseOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'admissionsclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });

    const contactPrimary = contactPrimaryFromState(cerebralTest);
    const petitionerContactId = contactPrimary.contactId;

    await cerebralTest.runSequence(
      'gotoEditPetitionerInformationInternalSequence',
      {
        contactId: petitionerContactId,
        docketNumber: cerebralTest.docketNumber,
      },
    );

    expect(contactPrimary.email).toBeUndefined();
    expect(cerebralTest.getState('currentPage')).toEqual(
      'EditPetitionerInformationInternal',
    );
    expect(cerebralTest.getState('form.contact.updatedEmail')).toBeUndefined();
    expect(cerebralTest.getState('form.contact.serviceIndicator')).toBe(
      'Paper',
    );

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.updatedEmail',
      value: 'petitioner@example.com',
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.confirmEmail',
      value: 'petitioner@example.com',
    });
    await cerebralTest.runSequence('submitEditPetitionerSequence');

    expect(cerebralTest.getState('modal.showModal')).toBe(
      'MatchingEmailFoundModal',
    );
    await cerebralTest.runSequence('dismissModalSequence');
    expect(cerebralTest.getState('currentPage')).toEqual(
      'EditPetitionerInformationInternal',
    );

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.updatedEmail',
      value: validEmail,
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.confirmEmail',
      value: validEmail,
    });
    await cerebralTest.runSequence('submitEditPetitionerSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});
    expect(cerebralTest.getState('modal.showModal')).toBe(
      'NoMatchingEmailFoundModal',
    );

    await cerebralTest.runSequence(
      'submitUpdatePetitionerInformationFromModalSequence',
    );

    expect(cerebralTest.getState('modal.showModal')).toBeUndefined();
    expect(cerebralTest.getState('currentPage')).toEqual('CaseDetailInternal');
    expect(cerebralTest.getState('screenMetadata.pendingEmails')).toEqual({
      [petitionerContactId]: validEmail,
    });
  }, 300000);
});
