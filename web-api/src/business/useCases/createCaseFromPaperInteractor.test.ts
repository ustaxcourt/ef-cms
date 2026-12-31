/* eslint-disable max-lines */
import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import { getDocketEntriesByDocumentIds } from '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocumentIds';
import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  CONTACT_TYPES,
  COUNTRY_TYPES,
  INITIAL_DOCUMENT_TYPES,
  PARTY_TYPES,
  PAYMENT_STATUS,
  PETITIONS_SECTION,
  ROLES,
} from '@shared/business/entities/EntityConstants';
import { InvalidRequest, UnauthorizedError } from '@web-api/errors/errors';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { createCaseFromPaperInteractor } from './createCaseFromPaperInteractor';
import { createISODateString } from '@shared/business/utilities/DateHandler';
import {
  mockPetitionerUser,
  mockPetitionsClerkUser,
} from '@shared/test/mockAuthUsers';
import { generateDocketNumber } from '@web-api/persistence/postgres/cases/generateDocketNumber';
import { getUserById as getUserByIdMock } from '@web-api/persistence/postgres/users/getUserById';
import { upsertWorkItems } from '@web-api/persistence/postgres/workitems/upsertWorkItems';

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

describe('createCaseFromPaperInteractor', () => {
  const date = '2018-11-21T20:49:28.192Z';

  const mockCreateIsoDateString = createISODateString as jest.Mock;
  mockCreateIsoDateString.mockReturnValue(date);
  beforeEach(() => {
    (generateDocketNumber as jest.Mock).mockResolvedValue('00101-00');
    applicationContext.environment.stage = 'local';

    applicationContext
      .getUseCaseHelpers()
      .createCaseAndAssociations.mockResolvedValue(null);

    getUserById.mockReturnValue({
      name: 'Test Petitionsclerk',
      role: ROLES.petitionsClerk,
      section: PETITIONS_SECTION,
      userId: '6805d1ab-18d0-43ec-bafb-654e83405416',
    } as any);

    applicationContext
      .getPersistenceGateway()
      .saveWorkItem.mockResolvedValue(null);

    applicationContext.getUniqueId.mockReturnValue(
      'c54ba5a9-b37b-479d-9201-067ec6e335bb',
    );

    applicationContext.getUseCases().getUserInteractor.mockReturnValue({
      name: 'john doe',
      userId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
    });
  });

  it('throws an error if the user is not valid or authorized', async () => {
    await expect(
      createCaseFromPaperInteractor(
        applicationContext,
        {} as any,
        mockPetitionerUser,
      ),
    ).rejects.toThrow(new UnauthorizedError('Unauthorized'));
  });

  it('should throw InvalidRequest and not create the case when petitionFileId is missing', async () => {
    await expect(
      createCaseFromPaperInteractor(
        applicationContext,
        { petitionMetadata: {}, stinFileId: 'stin-1' } as any,
        mockPetitionsClerkUser,
      ),
    ).rejects.toThrow(new InvalidRequest('petitionFileId is required'));

    expect(
      applicationContext.getUseCaseHelpers().createCaseAndAssociations,
    ).not.toHaveBeenCalled();
  });

  it('should throw InvalidRequest and not create the case when a supplied file id is already attached to a docket entry', async () => {
    jest.mocked(getDocketEntriesByDocumentIds).mockResolvedValueOnce([
      {
        docketEntryId: 'existing-entry',
        docketNumber: '101-20',
        documentContentsId: null,
        documentIdBeforeSignature: null,
        documentStorageId: 'existing-storage',
      },
    ]);

    await expect(
      createCaseFromPaperInteractor(
        applicationContext,
        {
          applicationForWaiverOfFilingFeeFileId: 'apw-1',
          attachmentToPetitionFileId: 'atp-1',
          corporateDisclosureFileId: 'cds-1',
          petitionFileId: 'petition-1',
          petitionMetadata: {},
          requestForPlaceOfTrialFileId: 'rqt-1',
          stinFileId: 'stin-1',
        } as any,
        mockPetitionsClerkUser,
      ),
    ).rejects.toThrow(InvalidRequest);

    expect(getDocketEntriesByDocumentIds).toHaveBeenCalledWith({
      documentIds: ['petition-1', 'apw-1', 'atp-1', 'cds-1', 'rqt-1', 'stin-1'],
    });
    expect(
      applicationContext.getUseCaseHelpers().createCaseAndAssociations,
    ).not.toHaveBeenCalled();
  });

  it('should ignore docket entries and correspondence supplied in petitionMetadata so they cannot reference other cases documents', async () => {
    const forgedDocketEntry = {
      docketEntryId: 'b7d1f0e2-3c4a-4e5b-9f6a-7b8c9d0e1f2a',
      documentContentsId: '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b',
      documentIdBeforeSignature: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      documentStorageId: 'f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b',
      documentTitle: 'Order',
      documentType: 'Order',
      eventCode: 'O',
      filedBy: 'Test Petitionsclerk',
      isOnDocketRecord: true,
    };
    const forgedCorrespondence = {
      correspondenceId: 'c0ffee00-1234-4abc-8def-0123456789ab',
      documentTitle: 'Correspondence',
      filedBy: 'Test Petitionsclerk',
      filingDate: date,
    };

    const petitionFileId = '413f62ce-d7c8-446e-aeda-14a2a625a626';

    await createCaseFromPaperInteractor(
      applicationContext,
      {
        petitionFileId,
        petitionMetadata: {
          archivedCorrespondences: [forgedCorrespondence],
          archivedDocketEntries: [forgedDocketEntry],
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          correspondence: [forgedCorrespondence],
          docketEntries: [forgedDocketEntry],
          filingType: 'Myself',
          hasIrsNotice: false,
          mailingDate: 'testing',
          partyType: PARTY_TYPES.petitioner,
          petitionFile: new File([], 'petitionFile.pdf'),
          petitionFileSize: 1,
          petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
          petitioners: [
            {
              address1: '99 South Oak Lane',
              city: 'Dignissimos voluptat',
              contactType: CONTACT_TYPES.primary,
              countryType: COUNTRY_TYPES.DOMESTIC,
              name: 'Diana Prince',
              phone: '+1 (215) 128-6587',
              postalCode: '69580',
              state: 'AR',
            },
          ],
          orderDesignatingPlaceOfTrial: true,
          procedureType: 'Small',
          receivedAt: applicationContext.getUtilities().createISODateString(),
        },
      } as any,
      mockPetitionsClerkUser,
    );

    const { caseToCreate } = (
      applicationContext.getUseCaseHelpers()
        .createCaseAndAssociations as jest.Mock
    ).mock.calls[0][0];

    expect(
      caseToCreate.docketEntries.map(entry => entry.docketEntryId),
    ).toEqual([petitionFileId]);
    expect(caseToCreate.docketEntries[0].documentStorageId).toEqual(
      petitionFileId,
    );
    expect(caseToCreate.archivedDocketEntries).toEqual([]);
    expect(caseToCreate.archivedCorrespondences).toEqual([]);
    expect(caseToCreate.correspondence).toEqual([]);
  });

  it('creates a new case from paper and returns a case with a history of case statuses', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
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
          requestForPlaceOfTrialFile: new File(
            [],
            'requestForPlaceOfTrialFile.pdf',
          ),
          requestForPlaceOfTrialFileSize: 1,
          stinFile: new File([], 'stinFile.pdf'),
          stinFileSize: 1,
        },
        requestForPlaceOfTrialFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      } as any,
      mockPetitionsClerkUser,
    );

    const expectedCaseStatus = {
      changedBy: mockPetitionsClerkUser.name,
      date: createISODateString(),
      updatedCaseStatus: CASE_STATUS_TYPES.new,
    };

    expect(caseFromPaper.caseDetail).toMatchObject({
      caseStatusHistory: [expectedCaseStatus],
      isStjEligible: true,
    });
  });

  it('adds an applicationForWaiverOfFilingFee docket entry to the case', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        applicationForWaiverOfFilingFeeFileId:
          '413f62ce-7c8d-446e-aeda-14a2a625a611',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          contactSecondary: {},
          filingType: 'Myself',
          hasIrsNotice: true,
          irsNoticeDate: date,
          mailingDate: 'testing',
          orderDesignatingPlaceOfTrial: true,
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
          procedureType: 'Small',
          receivedAt: applicationContext.getUtilities().createISODateString(),
        },
      } as any,
      mockPetitionsClerkUser,
    );

    const applicationForWaiverOfFilingFeeDocketEntry =
      caseFromPaper.caseDetail.docketEntries.find(
        d =>
          d.eventCode ===
          INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee.eventCode,
      );
    expect(applicationForWaiverOfFilingFeeDocketEntry).toMatchObject({
      docketEntryId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      docketNumber: '101-00',
      documentTitle: 'Application for Waiver of Filing Fee',
      documentType: 'Application for Waiver of Filing Fee',
      eventCode: 'APW',
      isOnDocketRecord: false,
      isPaper: true,
    });
  });

  it('adds a Corporate Disclosure Statement docket entry to the case', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          contactSecondary: {},
          corporateDisclosureFile: new File(
            [],
            'corporate disclosure file.pdf',
          ),
          corporateDisclosureFileSize: 1,
          filingType: 'Myself',
          hasIrsNotice: true,
          irsNoticeDate: date,
          mailingDate: 'testing',
          orderDesignatingPlaceOfTrial: true,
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
          procedureType: 'Small',
          receivedAt: applicationContext.getUtilities().createISODateString(),
        },
      } as any,
      mockPetitionsClerkUser,
    );

    const corporateDisclosureDocketEntry =
      caseFromPaper.caseDetail.docketEntries.find(
        d =>
          d.eventCode === INITIAL_DOCUMENT_TYPES.corporateDisclosure.eventCode,
      );
    expect(corporateDisclosureDocketEntry).toMatchObject({
      docketEntryId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      docketNumber: '101-00',
      documentTitle: 'Corporate Disclosure Statement',
      documentType: 'Corporate Disclosure Statement',
      eventCode: 'DISC',
      isOnDocketRecord: false,
      isPaper: true,
    });
  });

  it('adds a STIN docket entry to the case with index 0', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          contactSecondary: {},
          filingType: 'Myself',
          hasIrsNotice: true,
          irsNoticeDate: date,
          mailingDate: 'testing',
          orderDesignatingPlaceOfTrial: true,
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
          procedureType: 'Small',
          receivedAt: applicationContext.getUtilities().createISODateString(),
          stinFile: new File([], 'stinFile.pdf'),
          stinFileSize: 1,
        },
        stinFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      } as any,
      mockPetitionsClerkUser,
    );

    const stinDocketEntry = caseFromPaper.caseDetail.docketEntries.find(
      d => d.eventCode === INITIAL_DOCUMENT_TYPES.stin.eventCode,
    );
    expect(stinDocketEntry).toMatchObject({
      docketEntryId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      docketNumber: '101-00',
      documentType: 'Statement of Taxpayer Identification',
      eventCode: 'STIN',
      index: 0,
      isOnDocketRecord: false,
      isPaper: true,
    });
  });

  it('adds an RQT docket entry to the case when an RQT file is attached', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          contactSecondary: {},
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
          requestForPlaceOfTrialFile: new File(
            [],
            'requestForPlaceOfTrialFile.pdf',
          ),
          requestForPlaceOfTrialFileSize: 1,
        },
        requestForPlaceOfTrialFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      } as any,
      mockPetitionsClerkUser,
    );

    const rqtDocketEntry = caseFromPaper.caseDetail.docketEntries.find(
      d =>
        d.eventCode === INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.eventCode,
    );
    expect(rqtDocketEntry).toMatchObject({
      docketEntryId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      docketNumber: '101-00',
      documentTitle: 'Request for Place of Trial at Fresno, California',
      documentType: 'Request for Place of Trial',
      eventCode: 'RQT',
      isOnDocketRecord: false,
      isPaper: true,
    });
  });

  it('adds an ATP docket entry to the case when an ATP file is attached', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        attachmentToPetitionFileId: '513f62ce-7c8d-446e-aeda-14a2a625a611',
        attachmentToPetitionFileSize: '6',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          filingType: 'Myself',
          hasIrsNotice: true,
          irsNoticeDate: date,
          mailingDate: 'testing',
          orderDesignatingPlaceOfTrial: true,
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
          procedureType: 'Small',
          receivedAt: applicationContext.getUtilities().createISODateString(),
        },
      } as any,
      mockPetitionsClerkUser,
    );

    const atpDocketEntry = caseFromPaper.caseDetail.docketEntries.find(
      d =>
        d.eventCode === INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
    );
    expect(atpDocketEntry).toMatchObject({
      docketEntryId: '513f62ce-7c8d-446e-aeda-14a2a625a611',
      docketNumber: '101-00',
      documentTitle: 'Attachment to Petition',
      documentType: 'Attachment to Petition',
      eventCode: 'ATP',
      isOnDocketRecord: true,
      isPaper: true,
    });
  });

  it('creates a case from paper with a secondary contact', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          contactSecondary: {
            address1: '99 South Oak Lane',
            address2: 'Culpa numquam saepe ',
            address3: 'Eaque voluptates com',
            city: 'Dignissimos voluptat',
            countryType: COUNTRY_TYPES.DOMESTIC,
            email: 'petitioner1@example.com',
            name: 'Bob Prince',
            phone: '+1 (215) 128-6587',
            postalCode: '69580',
            state: 'AR',
          },
          filingType: 'Myself',
          hasIrsNotice: true,
          irsNoticeDate: date,
          mailingDate: 'test',
          partyType: PARTY_TYPES.petitionerSpouse,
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
          requestForPlaceOfTrialFile: new File(
            [],
            'requestForPlaceOfTrialFile.pdf',
          ),
          requestForPlaceOfTrialFileSize: 1,
          stinFile: new File([], 'stinFile.pdf'),
          stinFileSize: 1,
        },
        requestForPlaceOfTrialFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        stinFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      } as any,
      mockPetitionsClerkUser,
    );

    expect(caseFromPaper).toBeDefined();
  });

  it('creates a case from paper with a request for place of trial and preferred trial city', async () => {
    const caseFromPaper = await createCaseFromPaperInteractor(
      applicationContext,
      {
        corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          contactSecondary: {},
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
          requestForPlaceOfTrialFile: new File(
            [],
            'requestForPlaceOfTrialFile.pdf',
          ),
          requestForPlaceOfTrialFileSize: 1,
          stinFile: new File([], 'stinFile.pdf'),
          stinFileSize: 1,
        },
        requestForPlaceOfTrialFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      } as any,
      mockPetitionsClerkUser,
    );

    const reqForPlaceOfTrialDocketEntry =
      caseFromPaper.caseDetail.docketEntries.find(
        d =>
          d.eventCode ===
          INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.eventCode,
      );

    expect(reqForPlaceOfTrialDocketEntry).toBeDefined();

    expect(caseFromPaper).toBeDefined();
  });

  it('should save work items', async () => {
    await createCaseFromPaperInteractor(
      applicationContext,
      {
        corporateDisclosureFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
        petitionFileId: '413f62ce-d7c8-446e-aeda-14a2a625a626',
        petitionMetadata: {
          caseCaption: 'caseCaption',
          caseType: CASE_TYPES_MAP.other,
          contactSecondary: {},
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
          requestForPlaceOfTrialFile: new File(
            [],
            'requestForPlaceOfTrialFile.pdf',
          ),
          requestForPlaceOfTrialFileSize: 1,
          stinFile: new File([], 'stinFile.pdf'),
          stinFileSize: 1,
        },
        requestForPlaceOfTrialFileId: '413f62ce-7c8d-446e-aeda-14a2a625a611',
      } as any,
      mockPetitionsClerkUser,
    );
    expect(upsertWorkItems).toHaveBeenCalled();
  });
});
