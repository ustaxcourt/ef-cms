import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);
import {
  CASE_TYPES_MAP,
  CONTACT_TYPES,
  COUNTRY_TYPES,
  PARTY_TYPES,
  ROLES,
  STATUS_REPORT_ORDER_OPTIONS,
} from '@shared/business/entities/EntityConstants';
import { Case } from '@shared/business/entities/cases/Case';
import { ServiceUnavailableError } from '@web-api/errors/errors';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import {
  mockJudgeUser,
  mockPetitionerUser,
  mockPetitionsClerkUser,
  mockPrivatePractitionerUser,
} from '@shared/test/mockAuthUsers';
import { updateCourtIssuedOrderInteractor } from './updateCourtIssuedOrderInteractor';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { updateCaseAndAssociations as updateCaseAndAssociationsMock } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { tryGetLocks as tryGetLocksMock } from '@web-api/persistence/postgres/utils/operation/tryGetLocks';
import { getUserById as getUserByIdMock } from '@web-api/persistence/postgres/users/getUserById';

const getUserById = jest.mocked(getUserByIdMock);

describe('updateCourtIssuedOrderInteractor', () => {
  const mockUserId = applicationContext.getUniqueId();
  let mockUserById;
  const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
  const updateCaseAndAssociations = jest
    .mocked(updateCaseAndAssociationsMock)
    .mockImplementation(({ caseToUpdate }) => Promise.resolve(caseToUpdate));
  const tryGetLocks = jest.mocked(tryGetLocksMock);

  const caseRecord = {
    caseCaption: 'Caption',
    caseType: CASE_TYPES_MAP.deficiency,
    createdAt: '',
    docketEntries: [
      {
        docketEntryId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentStorageId: '1c605f8a-cc66-4317-a6b6-4189e86eac3f',
        docketNumber: '45678-18',
        documentContentsId: '442f46fd-727b-485c-8998-a0138593cebe',
        documentType: 'Answer',
        eventCode: 'A',
        filedBy: 'Test Petitioner',
        filedByRole: ROLES.petitioner,
        isDraft: true,
        userId: mockUserId,
      },
      {
        docketEntryId: 'a75e4cc8-deed-42d0-b7b0-3846004fe3f9',
        docketNumber: '45678-18',
        documentType: 'Answer',
        eventCode: 'A',
        filedBy: 'Test Petitioner',
        filedByRole: ROLES.petitioner,
        userId: mockUserId,
      },
      {
        docketEntryId: 'd3cc11ab-bbee-4d09-bc66-da267f3cfd07',
        docketNumber: '45678-18',
        documentType: 'Answer',
        eventCode: 'A',
        filedBy: 'Test Petitioner',
        filedByRole: ROLES.petitioner,
        userId: mockUserId,
      },
    ],
    docketNumber: '45678-18',
    filingType: 'Myself',
    partyType: PARTY_TYPES.petitioner,
    petitioners: [
      {
        address1: '123 Main St',
        city: 'Somewhere',
        contactType: CONTACT_TYPES.primary,
        countryType: COUNTRY_TYPES.DOMESTIC,
        email: 'fieri@example.com',
        name: 'Roslindis Angelino',
        phone: '1234567890',
        postalCode: '12345',
        state: 'CA',
      },
    ],
    preferredTrialCity: 'Fresno, California',
    procedureType: 'Small',
    role: ROLES.petitioner,
    userId: '3433e36f-3b50-4c92-aa55-6efb4e432883',
  };

  beforeEach(() => {
    mockUserById = {
      name: 'bob',
      userId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
    };

    getUserById.mockImplementation(() => mockUserById);

    getCaseByDocketNumber.mockResolvedValue(caseRecord);
  });

  it('should throw an error if not authorized', async () => {
    // mockCurrentUser.role = ROLES.privatePractitioner;
    mockUserById = { name: 'bob' };

    await expect(
      updateCourtIssuedOrderInteractor(
        applicationContext,
        {
          docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          documentMetadata: {
            docketNumber: caseRecord.docketNumber,
            documentType: 'Order to Show Cause',
            eventCode: 'OSC',
          },
        },
        mockPrivatePractitionerUser,
      ),
    ).rejects.toThrow('Unauthorized');
  });

  it('should throw an error if document is not found', async () => {
    getUserById.mockImplementation(() => mockUserById);

    await expect(
      updateCourtIssuedOrderInteractor(
        applicationContext,
        {
          docketEntryIdToEdit: '986fece3-6325-4418-bb28-a7095e6707b4',
          documentMetadata: {
            docketNumber: caseRecord.docketNumber,
            documentType: 'Order to Show Cause',
            eventCode: 'OSC',
          },
        },
        mockPetitionsClerkUser,
      ),
    ).rejects.toThrow('Document not found');
  });

  it('update existing document within case', async () => {
    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: 'Order of Dismissal for Lack of Jurisdiction',
          documentType: 'Notice',
          draftOrderState: {
            documentType: 'Order of Dismissal for Lack of Jurisdiction',
            eventCode: 'ODJ',
          },
          eventCode: 'NOT',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(3);
    expect(updateCaseAndAssociations).toHaveBeenCalledWith(
      expect.objectContaining({
        caseToUpdate: expect.objectContaining({
          docketEntries: expect.arrayContaining([
            expect.objectContaining({
              documentType: 'Order of Dismissal for Lack of Jurisdiction',
              eventCode: 'ODJ',
              freeText: 'Order of Dismissal for Lack of Jurisdiction',
            }),
          ]),
        }),
      }),
    );
  });

  it('should not populate free text for OSCP', async () => {
    const mockDocumentTitle = 'Order to Show Cause Title';

    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: mockDocumentTitle,
          documentType: 'Notice',
          draftOrderState: {
            documentType: 'Order to Show Cause',
            eventCode: 'OSCP',
          },
          eventCode: 'NOT',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(3);
    expect(updateCaseAndAssociations).toHaveBeenCalledWith(
      expect.objectContaining({
        caseToUpdate: expect.objectContaining({
          docketEntries: expect.arrayContaining([
            expect.not.objectContaining({
              freeText: mockDocumentTitle,
            }),
          ]),
        }),
      }),
    );
  });

  it('should not populate free text for OF', async () => {
    const mockDocumentTitle = 'Order for Filing Fee Title';

    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: mockDocumentTitle,
          documentType: 'Notice',
          draftOrderState: {
            documentType: 'Order for Filing Fee',
            eventCode: 'OF',
          },
          eventCode: 'NOT',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(3);
    expect(updateCaseAndAssociations).toHaveBeenCalledWith(
      expect.objectContaining({
        caseToUpdate: expect.objectContaining({
          docketEntries: expect.arrayContaining([
            expect.not.objectContaining({
              freeText: mockDocumentTitle,
            }),
          ]),
        }),
      }),
    );
  });

  it('should not populate free text for OAP', async () => {
    const mockDocumentTitle = 'Order for Amended Petition Title';
    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: mockDocumentTitle,
          documentType: 'Notice',
          draftOrderState: {
            documentType: 'Order for Amended Petition',
            eventCode: 'OAP',
          },
          eventCode: 'NOT',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(3);
    expect(updateCaseAndAssociations).toHaveBeenCalledWith(
      expect.objectContaining({
        caseToUpdate: expect.objectContaining({
          docketEntries: expect.arrayContaining([
            expect.not.objectContaining({
              freeText: mockDocumentTitle,
            }),
          ]),
        }),
      }),
    );
  });

  it('should not update freeText on existing document within case if not an order type', async () => {
    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: 'Notice Title',
          documentType: 'Notice',
          eventCode: 'A',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(3);
    expect(updateCaseAndAssociations).toHaveBeenCalledWith(
      expect.objectContaining({
        caseToUpdate: expect.objectContaining({
          docketEntries: expect.arrayContaining([
            expect.objectContaining({
              documentType: 'Notice',
              eventCode: 'A',
              freeText: undefined,
            }),
          ]),
        }),
      }),
    );
  });

  describe('status report orders', () => {
    const statusReportOrderId = 'c54ba5a9-b37b-479d-9201-067ec6e335bb';

    const updateStatusReportOrder = async ({
      currentEventCode,
      strickenFromTrialSessions,
    }: {
      currentEventCode: string;
      strickenFromTrialSessions: boolean;
    }): Promise<RawDocketEntry> => {
      const formFields = {
        documentTitle: 'Order',
        dueDate: '2024-11-05',
        eventCode: 'O',
        jurisdiction: STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.retained,
        orderType: STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport,
        statusReportFilingDate: '2024-06-28',
        statusReportIndex: '5',
        strickenFromTrialSessions,
      };

      getCaseByDocketNumber.mockResolvedValue({
        ...caseRecord,
        docketEntries: [
          {
            ...caseRecord.docketEntries[0],
            documentType: 'Order that jurisdiction is retained',
            draftOrderState: formFields,
            eventCode: currentEventCode,
          },
          ...caseRecord.docketEntries.slice(1),
        ],
      });

      await updateCourtIssuedOrderInteractor(
        applicationContext,
        {
          docketEntryIdToEdit: statusReportOrderId,
          documentMetadata: {
            ...formFields,
            docketNumber: caseRecord.docketNumber,
            draftOrderState: { ...formFields },
          },
        },
        mockJudgeUser,
      );

      const { docketEntries } =
        updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
      expect(docketEntries).toHaveLength(caseRecord.docketEntries.length);

      return docketEntries.find(
        entry => entry.docketEntryId === statusReportOrderId,
      ) as RawDocketEntry;
    };

    it('should set the event code to OJR and generate free text when the case is stricken and jurisdiction is retained', async () => {
      const updatedOrder = await updateStatusReportOrder({
        currentEventCode: 'O',
        strickenFromTrialSessions: true,
      });

      const expectedFreeText =
        '. Parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session.';
      expect(updatedOrder).toMatchObject({
        documentType: 'Order that jurisdiction is retained',
        draftOrderState: { freeText: expectedFreeText },
        eventCode: 'OJR',
        freeText: expectedFreeText,
      });
    });

    it('should set the event code to O and generate free text when an OJR is edited so that the case is not stricken', async () => {
      const updatedOrder = await updateStatusReportOrder({
        currentEventCode: 'OJR',
        strickenFromTrialSessions: false,
      });

      expect(updatedOrder).toMatchObject({
        eventCode: 'O',
        freeText: 'Order parties by 11/05/2024 shall file a status report.',
      });
      expect(updatedOrder.documentType).toBeUndefined();
    });
  });

  it('stores documentContents in S3 if present', async () => {
    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: caseRecord.docketEntries[0].docketEntryId,
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: 'the contents!',
          documentType: 'Order to Show Cause',
          draftOrderState: {
            documentContents: 'the contents!',
            richText: '<b>the contents!</b>',
          },
          eventCode: 'OSC',
          richText: '<b>the contents!</b>',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(
      applicationContext.getUseCaseHelpers().countPagesInDocument.mock
        .calls[0][0],
    ).toMatchObject({
      documentStorageId: caseRecord.docketEntries[0].documentStorageId,
    });
    expect(
      applicationContext.getPersistenceGateway().saveDocumentFromLambda.mock
        .calls[0][0],
    ).toMatchObject({ useTempBucket: false });
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[2]
        .documentContents,
    ).toBeUndefined();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[2]
        .draftOrderState,
    ).toBeUndefined();
  });

  it('should still contain the case caption in documentContents when edited', async () => {
    const mockContents = 'the contents!';

    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: mockContents,
          documentType: 'Order to Show Cause',
          draftOrderState: {
            documentContents: mockContents,
            richText: '<b>the contents!</b>',
          },
          eventCode: 'OSC',
          richText: '<b>the contents!</b>',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
      },
      mockPetitionsClerkUser,
    );

    const newCaseEntity = new Case(caseRecord, {
      authorizedUser: mockPetitionerUser,
    });

    const expectedDocumentContents =
      mockContents +
      ` ${newCaseEntity.docketNumberWithSuffix} ${newCaseEntity.caseCaption}`;

    const expectedContentsToStore = {
      documentContents: expectedDocumentContents,
      richText: `<b>${mockContents}</b>`,
    };

    expect(
      applicationContext.getPersistenceGateway().saveDocumentFromLambda.mock
        .calls[0][0],
    ).toMatchObject({
      document: Buffer.from(JSON.stringify(expectedContentsToStore)),
    });
  });

  it('does not update non-editable fields on document', async () => {
    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentType: 'Order to Show Cause',
          draftOrderState: undefined,
          eventCode: 'OSC',
          judge: 'Judge Judgy',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(3);
  });

  it('should throw a ServiceUnavailableError if the Case is currently locked', async () => {
    tryGetLocks.mockResolvedValueOnce([
      { successfullyLocked: false, identifier: 'abc' },
    ]);

    await expect(
      updateCourtIssuedOrderInteractor(
        applicationContext,
        {
          docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          documentMetadata: {
            docketNumber: caseRecord.docketNumber,
            documentTitle: 'Order of Dismissal for Lack of Jurisdiction',
            documentType: 'Notice',
            draftOrderState: {
              documentType: 'Order of Dismissal for Lack of Jurisdiction',
              eventCode: 'ODJ',
            },
            eventCode: 'NOT',
          },
        },
        mockPetitionsClerkUser,
      ),
    ).rejects.toThrow(ServiceUnavailableError);

    expect(getCaseByDocketNumber).not.toHaveBeenCalled();
  });

  it('should acquire a lock on the case', async () => {
    await updateCourtIssuedOrderInteractor(
      applicationContext,
      {
        docketEntryIdToEdit: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: 'Order of Dismissal for Lack of Jurisdiction',
          documentType: 'Notice',
          draftOrderState: {
            documentType: 'Order of Dismissal for Lack of Jurisdiction',
            eventCode: 'ODJ',
          },
          eventCode: 'NOT',
        },
      },
      mockPetitionsClerkUser,
    );

    expect(tryGetLocks).toHaveBeenCalledWith(
      expect.objectContaining({
        identifiers: [`case|${caseRecord.docketNumber}`],
      }),
    );
  });
});
