import { COUNTRY_TYPES } from '@shared/business/entities/EntityConstants';
import { setupTest, uploadPetition, waitForCondition } from './helpers';

describe('Admissions Clerk modified petitioner address and email', () => {
  const cerebralTest = setupTest();

  const loginAsUser = async (email: string): Promise<void> => {
    await cerebralTest.runSequence('signOutSequence');
    await cerebralTest.runSequence('updateAuthenticationFormValueSequence', {
      email,
    });
    await cerebralTest.runSequence('updateAuthenticationFormValueSequence', {
      password: 'Testing1234$',
    });
    await cerebralTest.runSequence('submitLoginSequence');

    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('user.email') === email,
      maxWait: 30000,
    });

    expect(cerebralTest.getState('user.email')).toEqual(email);
  };

  beforeEach(async () => {
    const { docketNumber } = await uploadPetition(cerebralTest);
    if (!docketNumber) {
      throw new Error('Unable to create a case for this test');
    }

    cerebralTest.docketNumber = docketNumber;
    await loginAsUser('petitionsclerk@example.com');
    await cerebralTest.runSequence('gotoPetitionQcSequence', { docketNumber });
    await cerebralTest.runSequence('saveSavedCaseForLaterSequence');
    await cerebralTest.runSequence('openConfirmServeToIrsModalSequence');
    await cerebralTest.runSequence('serveCaseToIrsSequence');
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'WorkQueue' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 60000,
    });
    await loginAsUser('admissionsclerk@example.com');
  }, 120000);

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('updates petitioner address from domestic to international', async () => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });

    const { contactId } = cerebralTest.getState('caseDetail.petitioners.0');
    await cerebralTest.runSequence(
      'gotoEditPetitionerInformationInternalSequence',
      {
        contactId,
        docketNumber: cerebralTest.docketNumber,
      },
    );

    const formValues = {
      'contact.address1': '18 Castle Street',
      'contact.city': 'Dublin',
      'contact.country': 'Ireland',
      'contact.countryType': COUNTRY_TYPES.INTERNATIONAL,
      'contact.postalCode': 'K78 CH24',
      'contact.state': 'Adamstown',
    };

    for (const [key, value] of Object.entries(formValues)) {
      await cerebralTest.runSequence('updateFormValueSequence', {
        key,
        value,
      });
    }

    await cerebralTest.runSequence('submitEditPetitionerSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});
  });

  it('updates peitioner contact info to add email address', async () => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });

    const contactPrimary = cerebralTest.getState('caseDetail.petitioners.0');
    const email = `thiswillbreak-${cerebralTest.docketNumber.replace(
      '-',
      '',
    )}@example.com`;

    await cerebralTest.runSequence(
      'gotoEditPetitionerInformationInternalSequence',
      {
        contactId: contactPrimary.contactId,
        docketNumber: cerebralTest.docketNumber,
      },
    );

    const formValues = {
      'contact.confirmEmail': email,
      'contact.updatedEmail': email,
    };

    for (const [key, value] of Object.entries(formValues)) {
      await cerebralTest.runSequence('updateFormValueSequence', {
        key,
        value,
      });
    }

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
  });
});
