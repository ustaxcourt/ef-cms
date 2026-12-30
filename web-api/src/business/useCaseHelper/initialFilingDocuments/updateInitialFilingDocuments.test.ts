import {
  CONTACT_TYPES,
  INITIAL_DOCUMENT_TYPES,
  INITIAL_DOCUMENT_TYPES_MAP,
  PARTY_TYPES,
} from '@shared/business/entities/EntityConstants';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import { Case, getContactPrimary } from '@shared/business/entities/cases/Case';
import { MOCK_CASE } from '@shared/test/mockCase';
import { MOCK_DOCUMENTS } from '@shared/test/mockDocketEntry';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { deleteDocketEntry } from '@web-api/persistence/postgres/docketEntries/deleteDocketEntry';
import {
  mockDocketClerkUser,
  mockPetitionsClerkUser,
} from '@shared/test/mockAuthUsers';
import { updateInitialFilingDocuments } from './updateInitialFilingDocuments';

describe('addNewInitialFilingToCase', () => {
  const mockRQT = {
    docketEntryId: 'b6b81f4d-1e47-423a-8caf-6d2fdc3d3850',
    documentStorageId: 'b6b81f4d-1e47-423a-8caf-6d2fdc3d3850',
    documentType: 'Request for Place of Trial',
    eventCode: 'RQT',
    filedBy: 'Test Petitioner',
    isOnDocketRecord: true,
    userId: '50c62fa0-dd90-4244-b7c7-9cb2302d7688',
  };
  const mockSTIN = {
    docketEntryId: 'b6b81f4d-1e47-423a-8caf-6d2fdc3d3850',
    documentStorageId: 'b6b81f4d-1e47-423a-8caf-6d2fdc3d3850',
    documentType: 'Statement of Taxpayer Identification',
    eventCode: 'STIN',
    filedBy: 'Test Petitioner',
    userId: '50c62fa0-dd90-4244-b7c7-9cb2302d7688',
  };
  const mockPetition = MOCK_DOCUMENTS.find(
    mockDocument =>
      mockDocument.documentType ===
      INITIAL_DOCUMENT_TYPES.petition.documentType,
  );

  let mockOriginalCase;
  let mockCaseToUpdate;

  it('should add a new initial filing document to the case when the document does not exist on the original case', async () => {
    mockOriginalCase = new Case(
      { ...MOCK_CASE, docketEntries: [mockPetition] },
      { authorizedUser: mockPetitionsClerkUser },
    );

    mockCaseToUpdate = {
      ...MOCK_CASE,
      docketEntries: [...MOCK_CASE.docketEntries, mockRQT],
    };

    await updateInitialFilingDocuments({
      applicationContext,
      authorizedUser: mockPetitionsClerkUser,
      caseEntity: mockOriginalCase,
      caseToUpdate: mockCaseToUpdate,
    });

    const rqtFile = mockOriginalCase.docketEntries.find(
      d => d.documentType === mockRQT.documentType,
    );
    expect(rqtFile).toBeDefined();
    expect(rqtFile.index).toBeDefined();
  });

  it('should add a new STIN to the case when one does not exist on the original case', async () => {
    mockOriginalCase = new Case(
      { ...MOCK_CASE, docketEntries: [mockPetition] },
      { authorizedUser: mockPetitionsClerkUser },
    );

    mockCaseToUpdate = {
      ...MOCK_CASE,
      docketEntries: [...MOCK_CASE.docketEntries, mockSTIN],
    };

    await updateInitialFilingDocuments({
      applicationContext,
      authorizedUser: mockPetitionsClerkUser,
      caseEntity: mockOriginalCase,
      caseToUpdate: mockCaseToUpdate,
    });

    const stinFile = mockOriginalCase.docketEntries.find(
      d => d.eventCode === INITIAL_DOCUMENT_TYPES.stin.eventCode,
    );
    expect(stinFile).toBeDefined();
    expect(stinFile.index).toEqual(0);
  });

  it('should set isFileAttached and isPaper to true', async () => {
    mockOriginalCase = new Case(
      { ...MOCK_CASE, docketEntries: [mockPetition] },
      { authorizedUser: mockPetitionsClerkUser },
    );

    mockCaseToUpdate = {
      ...MOCK_CASE,
      docketEntries: [...MOCK_CASE.docketEntries, mockRQT],
    };

    await updateInitialFilingDocuments({
      applicationContext,
      authorizedUser: mockPetitionsClerkUser,
      caseEntity: mockOriginalCase,
      caseToUpdate: mockCaseToUpdate,
    });

    const filedDocument = mockOriginalCase.docketEntries.find(
      d => d.docketEntryId === mockRQT.docketEntryId,
    );
    expect(filedDocument.isFileAttached).toBeTruthy();
    expect(filedDocument.isPaper).toBeTruthy();
  });

  it('should set filers to [contactPrimaryId, contactSecondaryId] if there is a contactSecondary', async () => {
    const mockSecondaryId = 'b30dc487-e83b-4ec6-8f40-8e0d792e8bbe';
    mockOriginalCase = new Case(
      {
        ...MOCK_CASE,
        docketEntries: [mockPetition],
        partyType: PARTY_TYPES.petitionerSpouse,
        petitioners: [
          ...MOCK_CASE.petitioners,
          {
            ...MOCK_CASE.petitioners[0],
            contactId: mockSecondaryId,
            contactType: CONTACT_TYPES.secondary,
          },
        ],
      },
      { authorizedUser: mockPetitionsClerkUser },
    );

    mockCaseToUpdate = {
      ...MOCK_CASE,
      docketEntries: [...MOCK_CASE.docketEntries, mockRQT],
      partyType: PARTY_TYPES.petitionerSpouse,
      petitioners: [
        ...MOCK_CASE.petitioners,
        {
          ...MOCK_CASE.petitioners[0],
          contactId: mockSecondaryId,
          contactType: CONTACT_TYPES.secondary,
        },
      ],
    };

    await updateInitialFilingDocuments({
      applicationContext,
      authorizedUser: mockPetitionsClerkUser,
      caseEntity: mockOriginalCase,
      caseToUpdate: mockCaseToUpdate,
    });

    const filedDocument = mockOriginalCase.docketEntries.find(
      d => d.docketEntryId === mockRQT.docketEntryId,
    );
    expect(filedDocument.filers).toEqual([
      getContactPrimary(mockCaseToUpdate).contactId,
      mockSecondaryId,
    ]);
  });

  it('should throw when the document type cannot be mapped to an event code', async () => {
    const mockKey = 'mockInitialDocument';
    const mockDocumentType = 'Mock Initial Document';

    try {
      INITIAL_DOCUMENT_TYPES_MAP[mockKey] = mockDocumentType;

      mockOriginalCase = new Case(
        { ...MOCK_CASE, docketEntries: [mockPetition] },
        { authorizedUser: mockPetitionsClerkUser },
      );

      mockCaseToUpdate = {
        ...MOCK_CASE,
        docketEntries: [
          ...MOCK_CASE.docketEntries,
          {
            ...mockRQT,
            docketEntryId: applicationContext.getUniqueId(),
            documentType: mockDocumentType,
          },
        ],
      };

      await expect(
        updateInitialFilingDocuments({
          applicationContext,
          authorizedUser: mockPetitionsClerkUser,
          caseEntity: mockOriginalCase,
          caseToUpdate: mockCaseToUpdate,
        }),
      ).rejects.toThrow(
        `No event code found for document type: ${mockDocumentType}`,
      );
    } finally {
      delete INITIAL_DOCUMENT_TYPES_MAP[mockKey];
    }
  });

  it('should remove a new initial filing document from the case when the document does not exist on the case from the form', async () => {
    mockCaseToUpdate = { ...MOCK_CASE, docketEntries: [] };
    mockOriginalCase = new Case(
      {
        ...MOCK_CASE,
        docketEntries: [...MOCK_CASE.docketEntries, mockRQT],
      },
      { authorizedUser: mockPetitionsClerkUser },
    );

    await updateInitialFilingDocuments({
      applicationContext,
      authorizedUser: mockPetitionsClerkUser,
      caseEntity: mockOriginalCase,
      caseToUpdate: mockCaseToUpdate,
    });

    const rqtFile = mockOriginalCase.docketEntries.find(
      d => d.docketEntryId === mockRQT.docketEntryId,
    );
    expect(rqtFile).toBeUndefined();
  });

  describe('STIN visibility', () => {
    const mockUnservedPetition = { ...mockPetition, servedAt: undefined };

    beforeEach(() => {
      jest.mocked(deleteDocketEntry).mockClear();
      applicationContext.getPersistenceGateway().deleteDocumentFile.mockClear();
    });

    it('should not remove the STIN from the case when the authorized user cannot view the STIN and the form does not contain it', async () => {
      mockOriginalCase = new Case(
        {
          ...MOCK_CASE,
          docketEntries: [mockUnservedPetition, mockSTIN],
        },
        { authorizedUser: mockDocketClerkUser },
      );
      mockCaseToUpdate = { ...MOCK_CASE, docketEntries: [] };

      await updateInitialFilingDocuments({
        applicationContext,
        authorizedUser: mockDocketClerkUser,
        caseEntity: mockOriginalCase,
        caseToUpdate: mockCaseToUpdate,
      });

      const stinFile = mockOriginalCase.docketEntries.find(
        d => d.eventCode === INITIAL_DOCUMENT_TYPES.stin.eventCode,
      );
      expect(stinFile).toBeDefined();
      expect(deleteDocketEntry).not.toHaveBeenCalled();
      expect(
        applicationContext.getPersistenceGateway().deleteDocumentFile,
      ).not.toHaveBeenCalled();
    });

    it('should remove the STIN from the case when the authorized user can view the STIN and the form does not contain it', async () => {
      mockOriginalCase = new Case(
        {
          ...MOCK_CASE,
          docketEntries: [mockUnservedPetition, mockSTIN],
        },
        { authorizedUser: mockPetitionsClerkUser },
      );
      mockCaseToUpdate = { ...MOCK_CASE, docketEntries: [] };

      await updateInitialFilingDocuments({
        applicationContext,
        authorizedUser: mockPetitionsClerkUser,
        caseEntity: mockOriginalCase,
        caseToUpdate: mockCaseToUpdate,
      });

      const stinFile = mockOriginalCase.docketEntries.find(
        d => d.eventCode === INITIAL_DOCUMENT_TYPES.stin.eventCode,
      );
      expect(stinFile).toBeUndefined();
      expect(deleteDocketEntry).toHaveBeenCalledWith({
        docketEntryId: mockSTIN.docketEntryId,
        docketNumber: mockOriginalCase.docketNumber,
      });
      expect(
        applicationContext.getPersistenceGateway().deleteDocumentFile,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ key: mockSTIN.documentStorageId }),
      );
    });
  });

  it('should remove the original document and add the new one to the case when the document has been re-added', async () => {
    mockOriginalCase = new Case(
      { ...MOCK_CASE, docketEntries: [...MOCK_CASE.docketEntries, mockRQT] },
      { authorizedUser: mockPetitionsClerkUser },
    );

    const mockNewRQT = {
      ...mockRQT,
      docketEntryId: applicationContext.getUniqueId(),
    };
    mockCaseToUpdate = {
      ...MOCK_CASE,
      docketEntries: [...MOCK_CASE.docketEntries, mockNewRQT],
    };

    await updateInitialFilingDocuments({
      applicationContext,
      authorizedUser: mockPetitionsClerkUser,
      caseEntity: mockOriginalCase,
      caseToUpdate: mockCaseToUpdate,
    });

    const oldRqtFile = mockOriginalCase.docketEntries.find(
      d => d.docketEntryId === mockRQT.docketEntryId,
    );
    expect(oldRqtFile).toBeUndefined();
    expect(
      applicationContext.getPersistenceGateway().deleteDocumentFile.mock
        .calls[0][0],
    ).toEqual(expect.objectContaining({ key: mockRQT.documentStorageId }));
    const newRqtFile = mockOriginalCase.docketEntries.find(
      d => d.docketEntryId === mockNewRQT.docketEntryId,
    );
    expect(newRqtFile).toBeDefined();
    expect(newRqtFile.index).toBeDefined();
  });

  describe('multiple Attachment to Petition documents', () => {
    const mockFirstAtp = {
      docketEntryId: 'c3d4e5f6-1e47-423a-8caf-6d2fdc3d3851',
      documentStorageId: 'c3d4e5f6-1e47-423a-8caf-6d2fdc3d3851',
      documentType: INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
      eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
      filedBy: 'Test Petitioner',
      userId: '50c62fa0-dd90-4244-b7c7-9cb2302d7688',
    };
    const mockSecondAtp = {
      ...mockFirstAtp,
      docketEntryId: 'c3d4e5f6-1e47-423a-8caf-6d2fdc3d3852',
      documentStorageId: 'c3d4e5f6-1e47-423a-8caf-6d2fdc3d3852',
    };

    beforeEach(() => {
      jest.mocked(deleteDocketEntry).mockClear();
      applicationContext.getPersistenceGateway().deleteDocumentFile.mockClear();
    });

    it('should remove only the second ATP when that docket entry is absent from the form', async () => {
      mockOriginalCase = new Case(
        {
          ...MOCK_CASE,
          docketEntries: [mockPetition, mockFirstAtp, mockSecondAtp],
        },
        { authorizedUser: mockPetitionsClerkUser },
      );
      mockCaseToUpdate = {
        ...MOCK_CASE,
        docketEntries: [mockPetition, mockFirstAtp],
      };

      await updateInitialFilingDocuments({
        applicationContext,
        authorizedUser: mockPetitionsClerkUser,
        caseEntity: mockOriginalCase,
        caseToUpdate: mockCaseToUpdate,
      });

      expect(
        mockOriginalCase.docketEntries.find(
          d => d.docketEntryId === mockFirstAtp.docketEntryId,
        ),
      ).toBeDefined();
      expect(
        mockOriginalCase.docketEntries.find(
          d => d.docketEntryId === mockSecondAtp.docketEntryId,
        ),
      ).toBeUndefined();
      expect(deleteDocketEntry).toHaveBeenCalledTimes(1);
      expect(deleteDocketEntry).toHaveBeenCalledWith({
        docketEntryId: mockSecondAtp.docketEntryId,
        docketNumber: mockOriginalCase.docketNumber,
      });
      expect(
        applicationContext.getPersistenceGateway().deleteDocumentFile,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ key: mockSecondAtp.documentStorageId }),
      );
    });

    it('should leave both ATPs on the case when the form retains the same docket entry ids', async () => {
      mockOriginalCase = new Case(
        {
          ...MOCK_CASE,
          docketEntries: [mockPetition, mockFirstAtp, mockSecondAtp],
        },
        { authorizedUser: mockPetitionsClerkUser },
      );
      mockCaseToUpdate = {
        ...MOCK_CASE,
        docketEntries: [mockPetition, mockFirstAtp, mockSecondAtp],
      };

      await updateInitialFilingDocuments({
        applicationContext,
        authorizedUser: mockPetitionsClerkUser,
        caseEntity: mockOriginalCase,
        caseToUpdate: mockCaseToUpdate,
      });

      expect(
        mockOriginalCase.docketEntries.find(
          d => d.docketEntryId === mockFirstAtp.docketEntryId,
        ),
      ).toBeDefined();
      expect(
        mockOriginalCase.docketEntries.find(
          d => d.docketEntryId === mockSecondAtp.docketEntryId,
        ),
      ).toBeDefined();
      expect(deleteDocketEntry).not.toHaveBeenCalled();
      expect(
        applicationContext.getPersistenceGateway().deleteDocumentFile,
      ).not.toHaveBeenCalled();
    });

    it('should add a new ATP when the form includes an ATP docket entry id not on the original case', async () => {
      mockOriginalCase = new Case(
        {
          ...MOCK_CASE,
          docketEntries: [mockPetition, mockFirstAtp],
        },
        { authorizedUser: mockPetitionsClerkUser },
      );
      mockCaseToUpdate = {
        ...MOCK_CASE,
        docketEntries: [mockPetition, mockFirstAtp, mockSecondAtp],
      };

      await updateInitialFilingDocuments({
        applicationContext,
        authorizedUser: mockPetitionsClerkUser,
        caseEntity: mockOriginalCase,
        caseToUpdate: mockCaseToUpdate,
      });

      expect(
        mockOriginalCase.docketEntries.find(
          d => d.docketEntryId === mockFirstAtp.docketEntryId,
        ),
      ).toBeDefined();
      expect(
        mockOriginalCase.docketEntries.find(
          d => d.docketEntryId === mockSecondAtp.docketEntryId,
        ),
      ).toBeDefined();
      expect(deleteDocketEntry).not.toHaveBeenCalled();
    });
  });
});
