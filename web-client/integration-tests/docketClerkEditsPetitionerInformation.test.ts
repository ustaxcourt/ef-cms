import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import {
  contactPrimaryFromState,
  loginAsOperation,
  setupTest,
  uploadPetition,
} from './helpers';
import { performPetitionsClerkServesElectronicCaseToIrs } from './journey/petitionsClerkServesElectronicCaseToIrs';

describe('docket clerk edits the petitioner information', () => {
  const cerebralTest = setupTest();
  const { COUNTRY_TYPES, PARTY_TYPES } = applicationContext.getConstants();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('lets a docket clerk edit a petitioner address and generate a notice of change', async () => {
    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const caseDetail = await uploadPetition(cerebralTest, {
      contactSecondary: {
        address1: '734 Cowley Parkway',
        city: 'Somewhere',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'Secondary Person',
        phone: '+1 (884) 358-9729',
        postalCode: '77546',
        state: 'CT',
      },
      partyType: PARTY_TYPES.petitionerSpouse,
    });
    expect(caseDetail.docketNumber).toBeDefined();
    cerebralTest.docketNumber = caseDetail.docketNumber;

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: caseDetail.docketNumber,
    });
    const contactPrimary = contactPrimaryFromState(cerebralTest);

    await cerebralTest.runSequence(
      'gotoEditPetitionerInformationInternalSequence',
      {
        contactId: contactPrimary.contactId,
        docketNumber: caseDetail.docketNumber,
      },
    );

    expect(contactPrimary.address1).toEqual('734 Cowley Parkway');

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.address1',
      value: '',
    });

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.phone',
      value: '',
    });

    expect(cerebralTest.getState('form.contact.address1')).toBeUndefined();

    await cerebralTest.runSequence('submitEditPetitionerSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({
      contact: {
        address1: 'Enter mailing address',
        phone: 'Enter phone number',
      },
    });

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.phone',
      value: '1234567890',
    });

    await cerebralTest.runSequence('submitEditPetitionerSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({
      contact: {
        address1: 'Enter mailing address',
      },
    });

    await cerebralTest.runSequence(
      'gotoEditPetitionerInformationInternalSequence',
      {
        contactId: contactPrimary.contactId,
        docketNumber: caseDetail.docketNumber,
      },
    );

    expect(cerebralTest.getState('form.contact.address2')).toEqual(
      'Cum aut velit volupt',
    );

    expect(cerebralTest.getState('form.contact.address3')).toEqual(
      'Et sunt veritatis ei',
    );

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.address1',
      value: '123 Some Street',
    });

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.address2',
      value: '',
    });

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'contact.address3',
      value: '',
    });

    await cerebralTest.runSequence('submitEditPetitionerSequence');

    expect(cerebralTest.getState('currentPage')).toEqual('CaseDetailInternal');

    const updatedContactPrimary = contactPrimaryFromState(cerebralTest);

    expect(updatedContactPrimary.address1).toEqual('123 Some Street');

    expect(updatedContactPrimary.address2).toBeUndefined();
    expect(updatedContactPrimary.address3).toBeUndefined();

    const noticeDocument = cerebralTest
      .getState('caseDetail.docketEntries')
      .find(d => d.documentTitle === 'Notice of Change of Address');
    expect(noticeDocument.servedAt).toBeDefined();
  }, 600000);
});
