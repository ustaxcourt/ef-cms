import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import {
  CASE_TYPES,
  CASE_TYPES_MAP,
  CONTACT_TYPES,
  COUNTRY_TYPES,
  DOCKET_ENTRY_SEALED_TO_TYPES,
  PARTY_TYPES,
  PAYMENT_STATUS,
  PETITIONS_SECTION,
  ROLES,
  STIN_DOCKET_ENTRY_TYPE,
} from '@shared/business/entities/EntityConstants';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { createCaseFromPaperInteractor } from './createCaseFromPaperInteractor';
import { createISODateString } from '@shared/business/utilities/DateHandler';
import { mockPetitionsClerkUser } from '@shared/test/mockAuthUsers';
import { generateDocketNumber } from '@web-api/persistence/postgres/cases/generateDocketNumber';
import { getUserById as getUserByIdMock } from '@web-api/persistence/postgres/users/getUserById';
import { DbUser } from '@web-api/persistence/postgres/users/mapper';
const getUserById = jest.mocked(getUserByIdMock);

jest.mock('@shared/business/utilities/DateHandler', () => {
  const originalModule = jest.requireActual(
    '@shared/business/utilities/DateHandler',
  );
  return {
    __esModule: true,
    ...originalModule,
    createISODateString: jest.fn(),
  };
});

describe('createCaseFromPaperInteractor: Whistleblower Cases', () => {
  const date = '2018-11-21T20:49:28.192Z';

  const mockCreateIsoDateString = createISODateString as jest.Mock;
  mockCreateIsoDateString.mockReturnValue(date);
  beforeEach(() => {
    (generateDocketNumber as jest.Mock).mockResolvedValue('00101-00');
    applicationContext.environment.stage = 'local';

    applicationContext
      .getUseCaseHelpers()
      .createCaseAndAssociations.mockResolvedValue(null);

    getUserById.mockResolvedValue({
      name: 'Test Petitionsclerk',
      role: ROLES.petitionsClerk,
      section: PETITIONS_SECTION,
      userId: '6805d1ab-18d0-43ec-bafb-654e83405416',
    } as DbUser);

    applicationContext.getUseCases().getUserInteractor.mockReturnValue({
      name: 'john doe',
      userId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
    });
  });

  const caseToCreate = {
    applicationForWaiverOfFilingFeeFileId:
      '413f62ce-7c8d-446e-aeda-14a2a625a611',
    attachmentToPetitionFileId: '513f62ce-7c8d-446e-aeda-14a2a625a611',
    corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
    petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
    requestForPlaceOfTrialFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
    stinFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
  };

  const petitionMetadata = {
    caseCaption: 'caseCaption',
    filingType: 'Myself',
    hasIrsNotice: true,
    irsNoticeDate: date,
    mailingDate: 'testing',
    partyType: PARTY_TYPES.petitioner,
    petitionFile: new File([], 'petitionFile.pdf'),
    petitionFileSize: 1,
    petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
    petitioners: [
      {
        address1: '99 South Oak Lane',
        address2: 'Culpa numquam saepe ',
        address3: 'Eaque voluptates com',
        city: 'Dignissimos voluptat',
        contactType: CONTACT_TYPES.primary,
        countryType: COUNTRY_TYPES.DOMESTIC,
        email: 'petitioner1@example.com',
        name: 'Diana Prince',
        phone: '+1 (215) 128-6587',
        postalCode: '69580',
        state: 'AR',
      },
    ],
    preferredTrialCity: 'Fresno, California',
    procedureType: 'Small',
    receivedAt: applicationContext.getUtilities().createISODateString(),
    requestForPlaceOfTrialFile: new File([], 'requestForPlaceOfTrialFile.pdf'),
    requestForPlaceOfTrialFileSize: 1,
    stinFile: new File([], 'stinFile.pdf'),
    stinFileSize: 1,
    attachmentToPetitionFile: new Blob(),
    attachmentToPetitionFileSize: 100,
    hasVerifiedIrsNotice: true,
    isPaper: true,
    orderForCds: true,
    status: '',
    orderForFilingFee: true,
    contactPrimary: {
      address1: '99 South Oak Lane',
      address2: 'Culpa numquam saepe ',
      address3: 'Eaque voluptates com',
      city: 'Dignissimos voluptat',
      contactEmailAddress: 'email@example.com',
      countryType: COUNTRY_TYPES.DOMESTIC,
      email: 'petitioner1@example.com',
      name: 'Diana Prince',
      phone: '+1 (215) 128-6587',
      postalCode: '69580',
      state: 'AR',
    },
  };

  it('should automatically seal whistleblower cases and initial documents', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        ...caseToCreate,
        petitionMetadata: {
          ...petitionMetadata,
          caseType: CASE_TYPES_MAP.whistleblower,
        },
      },
      mockPetitionsClerkUser,
    );

    const callToCreateCaseAndAssociations =
      applicationContext.getUseCaseHelpers().createCaseAndAssociations.mock
        .calls[0][0].caseToCreate;

    [callToCreateCaseAndAssociations, caseFromPaper.caseDetail].forEach(
      result => {
        expect(result).toMatchObject({
          isSealed: true,
          sealedDate: createISODateString(),
        });

        result.docketEntries
          .filter(entry => entry.eventCode !== STIN_DOCKET_ENTRY_TYPE.eventCode)
          .forEach(entry => {
            expect(entry).toMatchObject({
              isSealed: true,
              sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
            });
          });
      },
    );
  });

  it.each(CASE_TYPES.filter(type => type !== CASE_TYPES_MAP.whistleblower))(
    'should not automatically seal %s cases and their initial documents',
    async caseType => {
      const caseFromPaper = await createCaseFromPaperInteractor(
        applicationContext,
        {
          ...caseToCreate,
          petitionMetadata: {
            ...petitionMetadata,
            caseType,
            statistics:
              caseType !== CASE_TYPES_MAP.deficiency
                ? []
                : [
                    {
                      irsDeficiencyAmount: '300',
                      irsTotalPenalties: '400',
                      penalties: [],
                      statisticId: '3c4a440d-00c9-458d-a113-23cc833e09c5',
                      year: '2019',
                      yearOrPeriod: 'Year',
                    },
                  ],
          },
        },
        mockPetitionsClerkUser,
      );

      const callToCreateCaseAndAssociations =
        applicationContext.getUseCaseHelpers().createCaseAndAssociations.mock
          .calls[0][0].caseToCreate;

      [callToCreateCaseAndAssociations, caseFromPaper.caseDetail].forEach(
        result => {
          expect(result).toMatchObject({
            isSealed: false,
            sealedDate: undefined,
          });

          result.docketEntries
            .filter(
              entry =>
                entry.isFileAttached &&
                entry.eventCode !== STIN_DOCKET_ENTRY_TYPE.eventCode,
            )
            .forEach(entry => {
              expect(entry).toMatchObject({
                isSealed: undefined,
                sealedTo: undefined,
              });
            });
        },
      );
    },
  );
});
