import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import {
  CASE_TYPES,
  CASE_TYPES_MAP,
  COUNTRY_TYPES,
  DOCKET_ENTRY_SEALED_TO_TYPES,
  PARTY_TYPES,
  ROLES,
  STIN_DOCKET_ENTRY_TYPE,
} from '@shared/business/entities/EntityConstants';
import { User } from '@shared/business/entities/User';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { createCaseInteractor } from './createCaseInteractor';
import { createISODateString } from '@shared/business/utilities/DateHandler';
import { upsertWorkItems } from '@web-api/persistence/postgres/workitems/upsertWorkItems';
import { generateDocketNumber } from '@web-api/persistence/postgres/cases/generateDocketNumber';
import { getUserById as getUserByIdMock } from '@web-api/persistence/postgres/users/getUserById';

const mockOpenSearchQueueSync = jest.fn();
jest.mock('@web-api/gateways/openSearch/openSearchGateway', () => ({
  openSearchGateway: () => ({
    queueSync: mockOpenSearchQueueSync,
  }),
}));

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

describe('createCaseInteractor: Whistleblower Cases', () => {
  let user;

  const mockPetitionMetadata = {
    caseType: CASE_TYPES_MAP.other,
    contactPrimary: {
      address1: '99 South Oak Lane',
      address2: 'Culpa numquam saepe ',
      address3: 'Eaque voluptates com',
      city: 'Dignissimos voluptat',
      countryType: COUNTRY_TYPES.DOMESTIC,
      email: 'petitioner1@example.com',
      name: 'Diana Prince',
      phone: '+1 (215) 128-6587',
      postalCode: '69580',
      state: 'AR',
    },
    contactSecondary: {},
    filingType: 'Myself',
    hasIrsNotice: true,
    irsNoticesRedactionAcknowledgement: true,
    partyType: PARTY_TYPES.petitioner,
    petitionFile: new File([], 'test.pdf'),
    petitionFileSize: 1,
    petitionRedactionAcknowledgement: true,
    preferredTrialCity: 'Fresno, California',
    procedureType: 'Small',
    signature: true,
    stinFile: new File([], 'test.pdf'),
    stinFileSize: 1,
  };
  const date = '2020-11-21T20:49:28.192Z';
  const mockCreateIsoDateString = createISODateString as jest.Mock;
  mockCreateIsoDateString.mockReturnValue(date);
  const getUserById = jest.mocked(getUserByIdMock);

  beforeEach(() => {
    user = new User({
      email: 'tom.petitioner@example.com',
      name: 'Test Petitioner',
      role: ROLES.petitioner,
      userId: '6805d1ab-18d0-43ec-bafb-654e83405416',
    });

    (generateDocketNumber as jest.Mock).mockResolvedValue('00101-00');
    (upsertWorkItems as jest.Mock).mockResolvedValue(null);

    getUserById.mockImplementation(() => user);

    applicationContext
      .getUseCases()
      .getUserInteractor.mockImplementation(() => user);
  });

  it('should automatically seal whistleblower cases and initial documents', async () => {
    const returnValue = await createCaseInteractor(
      applicationContext,
      {
        attachmentToPetitionFileIds: [
          'f09116b1-6a8c-4198-b661-0f06e9c6cbdc',
          '550e8400-e29b-41d4-a716-446655440000',
        ],
        corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          ...mockPetitionMetadata,
          caseType: CASE_TYPES_MAP.whistleblower,
        },
        stinFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      } as any,
      user,
    );

    const callToCreateCaseAndAssociations =
      applicationContext.getUseCaseHelpers().createCaseAndAssociations.mock
        .calls[0][0].caseToCreate;

    [callToCreateCaseAndAssociations, returnValue].forEach(result => {
      expect(result).toMatchObject({
        isSealed: true,
        sealedDate: createISODateString(),
      });

      result.docketEntries
        .filter(
          entry =>
            entry.isFileAttached &&
            entry.eventCode !== STIN_DOCKET_ENTRY_TYPE.eventCode,
        )
        .forEach(entry => {
          expect(entry).toMatchObject({
            isSealed: true,
            sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
          });
        });
    });
  });

  it.each(CASE_TYPES.filter(type => type !== CASE_TYPES_MAP.whistleblower))(
    'should not automatically seal %s cases and their initial documents',
    async caseType => {
      const returnedValue = await createCaseInteractor(
        applicationContext,
        {
          attachmentToPetitionFileIds: [
            'f09116b1-6a8c-4198-b661-0f06e9c6cbdc',
            '550e8400-e29b-41d4-a716-446655440000',
          ],
          corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
          petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
          petitionMetadata: {
            ...mockPetitionMetadata,
            caseType,
          },
          stinFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        } as any,
        user,
      );

      const callToCreateCaseAndAssociations =
        applicationContext.getUseCaseHelpers().createCaseAndAssociations.mock
          .calls[0][0].caseToCreate;

      expect(callToCreateCaseAndAssociations.isSealed).toBeUndefined();
      expect(callToCreateCaseAndAssociations.sealedDate).toBeUndefined();

      expect(returnedValue).toMatchObject({
        isSealed: false,
        sealedDate: undefined,
      });

      [callToCreateCaseAndAssociations, returnedValue].forEach(result => {
        result.docketEntries.forEach(entry => {
          expect(entry).toMatchObject({
            isSealed: undefined,
            sealedTo: undefined,
          });
        });
      });
    },
  );
});
