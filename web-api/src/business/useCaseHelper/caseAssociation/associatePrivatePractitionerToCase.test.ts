import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);
jest.mock('@web-api/persistence/postgres/cases/userOnCase/verifyCaseForUser');
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import { getDawsonLogger } from '@web-api/utilities/logger/getDawsonLogger';
import {
  CASE_TYPES_MAP,
  CONTACT_TYPES,
  COUNTRY_TYPES,
  PARTY_TYPES,
  ROLES,
  SERVICE_INDICATOR_TYPES,
} from '@shared/business/entities/EntityConstants';
import { MOCK_PRACTITIONER } from '@shared/test/mockUsers';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { associatePrivatePractitionerToCase } from './associatePrivatePractitionerToCase';
import {
  getContactPrimary,
  getContactSecondary,
} from '@shared/business/entities/cases/Case';
import { mockDocketClerkUser } from '@shared/test/mockAuthUsers';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { updateCaseAndAssociations as updateCaseAndAssociationsMock } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { verifyCaseForUser as verifyCaseForUserMock } from '@web-api/persistence/postgres/cases/userOnCase/verifyCaseForUser';

describe('associatePrivatePractitionerToCase', () => {
  const logger = getDawsonLogger();
  const errorSpy = jest.spyOn(logger, 'error');

  const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
  const updateCaseAndAssociations = jest.mocked(updateCaseAndAssociationsMock);
  const verifyCaseForUser = jest.mocked(verifyCaseForUserMock);

  let caseRecord;

  beforeEach(() => {
    caseRecord = {
      caseCaption: 'Case Caption',
      caseType: CASE_TYPES_MAP.deficiency,
      docketEntries: [
        {
          createdAt: '2018-11-21T20:49:28.192Z',
          docketEntryId: '9de27a7d-7c6b-434b-803b-7655f82d5e07',
          docketNumber: '123-19',
          documentTitle: 'Petition',
          documentType: 'Petition',
          eventCode: 'P',
          filedBy: 'Test Petitioner',
          filedByRole: ROLES.petitioner,
          processingStatus: 'pending',
          userId: '8100e22a-c7f2-4574-b4f6-eb092fca9f35',
        },
      ],
      docketNumber: '123-19',
      filingType: 'Myself',
      partyType: PARTY_TYPES.petitionerSpouse,
      petitioners: [
        {
          address1: '123 Main St',
          city: 'Somewhere',
          contactId: '007d0ea1-e7ce-4f13-a6bf-3e6d9167d6fd',
          contactType: CONTACT_TYPES.primary,
          countryType: COUNTRY_TYPES.DOMESTIC,
          email: 'petitioner@example.com',
          name: 'Test Petitioner',
          phone: '1234567',
          postalCode: '12345',
          serviceIndicator: SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
          state: 'TN',
        },
        {
          address1: '123 Main St',
          city: 'Somewhere',
          contactId: '999d0ea1-e7ce-4f13-a6bf-3e6d9167d6fd',
          contactType: CONTACT_TYPES.secondary,
          countryType: COUNTRY_TYPES.DOMESTIC,
          name: 'Test Petitioner Secondary',
          phone: '1234567',
          postalCode: '12345',
          serviceIndicator: SERVICE_INDICATOR_TYPES.SI_PAPER,
          state: 'TN',
        },
        {
          address1: '1234 Bain St',
          city: 'Somewhere',
          contactId: '111d0ea1-e7ce-4f13-a6bf-3e6d9167d6fd',
          contactType: CONTACT_TYPES.otherPetitioner,
          countryType: COUNTRY_TYPES.DOMESTIC,
          name: 'Test Petitioner Tertiary',
          phone: '1234567',
          postalCode: '12345',
          serviceIndicator: SERVICE_INDICATOR_TYPES.SI_PAPER,
          state: 'TN',
        },
      ],
      preferredTrialCity: 'Fresno, California',
      procedureType: 'Regular',
      userId: 'e8577e31-d6d5-4c4a-adc6-520075f3dde5',
    };

    getCaseByDocketNumber.mockResolvedValue(caseRecord);
  });

  it('should not add mapping if already there', async () => {
    verifyCaseForUser.mockResolvedValue(true);

    await associatePrivatePractitionerToCase({
      authorizedUser: mockDocketClerkUser,
      docketNumber: caseRecord.docketNumber,
      representing: [caseRecord.petitioners[0].contactId],
      user: MOCK_PRACTITIONER,
    });

    expect(updateCaseAndAssociations).not.toHaveBeenCalled();
  });

  it('should add mapping for a practitioner', async () => {
    verifyCaseForUser.mockResolvedValue(false);

    await associatePrivatePractitionerToCase({
      authorizedUser: mockDocketClerkUser,
      docketNumber: caseRecord.docketNumber,
      representing: [caseRecord.petitioners[0].contactId],
      user: MOCK_PRACTITIONER,
    });

    expect(updateCaseAndAssociations).toHaveBeenCalled();
  });

  it('should allow a court user to add a private practitioner to a sealed case without an entry of appearance', async () => {
    verifyCaseForUser.mockResolvedValue(false);
    getCaseByDocketNumber.mockResolvedValue({
      ...caseRecord,
      docketEntries: [],
      isSealed: true,
      sealedDate: '2020-01-01T00:00:00.000Z',
    });

    await associatePrivatePractitionerToCase({
      authorizedUser: mockDocketClerkUser,
      docketNumber: caseRecord.docketNumber,
      representing: [caseRecord.petitioners[0].contactId],
      user: MOCK_PRACTITIONER,
    });

    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate,
    ).toMatchObject({
      privatePractitioners: [{ userId: MOCK_PRACTITIONER.userId }],
    });
  });

  it('should throw and not update the case when any represented party is not a petitioner on the case', async () => {
    verifyCaseForUser.mockResolvedValue(false);

    await expect(
      associatePrivatePractitionerToCase({
        authorizedUser: mockDocketClerkUser,
        docketNumber: caseRecord.docketNumber,
        representing: [
          caseRecord.petitioners[0].contactId,
          'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        ],
        user: MOCK_PRACTITIONER,
      }),
    ).rejects.toThrow(
      'Private Practitioner must be associated with a petitioner on the case',
    );

    expect(updateCaseAndAssociations).not.toHaveBeenCalled();
  });

  it('should set petitioners to receive no service if the practitioner is representing them', async () => {
    verifyCaseForUser.mockResolvedValue(false);

    await associatePrivatePractitionerToCase({
      authorizedUser: mockDocketClerkUser,
      docketNumber: caseRecord.docketNumber,
      representing: [
        caseRecord.petitioners[0].contactId,
        caseRecord.petitioners[1].contactId,
        caseRecord.petitioners[2].contactId,
      ],
      user: MOCK_PRACTITIONER,
    });

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updateCaseAndAssociations).toHaveBeenCalled();
    updatedCase.petitioners.forEach(petitioner => {
      expect(petitioner.serviceIndicator).toEqual(
        SERVICE_INDICATOR_TYPES.SI_NONE,
      );
    });
  });

  it('should only set a petitioner to receive no service if the practitioner is only representing that petitioner', async () => {
    verifyCaseForUser.mockResolvedValue(false);

    await associatePrivatePractitionerToCase({
      authorizedUser: mockDocketClerkUser,
      docketNumber: caseRecord.docketNumber,
      representing: [caseRecord.petitioners[1].contactId],
      user: MOCK_PRACTITIONER,
    });

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(getContactSecondary(updatedCase)).toMatchObject({
      serviceIndicator: SERVICE_INDICATOR_TYPES.SI_NONE,
    });
    expect(getContactPrimary(updatedCase)).toMatchObject({
      serviceIndicator: SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
    });
  });

  it('BUG 9323: should create log if practitioner is already associated with case but does not appear in the privatePractitioners array', async () => {
    verifyCaseForUser.mockResolvedValueOnce(true);

    getCaseByDocketNumber.mockResolvedValueOnce({
      ...caseRecord,
      privatePractitioners: [],
    });

    await associatePrivatePractitionerToCase({
      authorizedUser: mockDocketClerkUser,
      docketNumber: caseRecord.docketNumber,
      representing: [],
      user: MOCK_PRACTITIONER,
    });

    expect(errorSpy).toHaveBeenCalledWith(
      `BUG 9323: Private Practitioner with userId: ${MOCK_PRACTITIONER.userId} was already associated with case ${caseRecord.docketNumber} but did not appear in the privatePractitioners array.`,
    );
  });

  it('BUG 9323: should create NO log if practitioner is already associated with case and DOES appear in the privatePractitioners array', async () => {
    verifyCaseForUser.mockResolvedValueOnce(true);

    getCaseByDocketNumber.mockResolvedValueOnce({
      ...caseRecord,
      privatePractitioners: [{ userId: MOCK_PRACTITIONER.userId }],
    });

    await associatePrivatePractitionerToCase({
      authorizedUser: mockDocketClerkUser,
      docketNumber: caseRecord.docketNumber,
      representing: [caseRecord.petitioners[0].contactId],
      user: MOCK_PRACTITIONER,
    });

    expect(applicationContext.logger.error).not.toHaveBeenCalled();
  });
});
