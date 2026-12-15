import { COUNTRY_TYPES } from '@shared/business/entities/EntityConstants';
import { loginAsOperation, setupTest } from './helpers';
import { petitionsClerkCreatesNewCaseOperation } from './journey/petitionsClerkCreatesNewCase';

describe('Admissions Clerk modified petitioner address and email', () => {
  const cerebralTest = setupTest();

  beforeEach(async () => {
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkCreatesNewCaseOperation(cerebralTest, {
      contactCountry: 'United States',
      contactCountryType: COUNTRY_TYPES.DOMESTIC,
      contactState: 'CT',
    });
    await loginAsOperation(cerebralTest, 'admissionsclerk@example.com');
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
