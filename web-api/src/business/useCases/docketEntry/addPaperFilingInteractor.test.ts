/* eslint-disable max-lines */
import '@web-api/persistence/postgres/caseDeadlines/mocks.jest';
import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import '@web-api/persistence/postgres/messages/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import { getDocketEntriesByDocumentIds } from '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocumentIds';
import { InvalidRequest } from '@web-api/errors/errors';
jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);
jest.mock('@shared/sharedAppContext.ts');
import {
  AUTOMATIC_BLOCKED_REASONS,
  CASE_STATUS_TYPES,
  DOCUMENT_PROCESSING_STATUS_OPTIONS,
  DOCUMENT_SERVED_MESSAGES,
  ROLES,
  SERVICE_INDICATOR_TYPES,
} from '@shared/business/entities/EntityConstants';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import {
  calculateISODate,
  createISODateString,
} from '@shared/business/utilities/DateHandler';
import {
  MOCK_CASE,
  MOCK_CONSOLIDATED_1_CASE_WITH_PAPER_SERVICE,
  MOCK_CONSOLIDATED_2_CASE_WITH_PAPER_SERVICE,
  MOCK_LEAD_CASE_WITH_PAPER_SERVICE,
} from '@shared/test/mockCase';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import {
  addPaperFilingInteractor,
  DocumentMetadata,
} from './addPaperFilingInteractor';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { docketClerkUser } from '@shared/test/mockUsers';
import { getFeatureFlagValues as getFeatureFlagValuesMock } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValues';
import { getCaseDeadlinesByDocketNumber as getCaseDeadlinesByDocketNumberMock } from '@web-api/persistence/postgres/caseDeadlines/getCaseDeadlinesByDocketNumber';
import { mockDocketClerkUser } from '@shared/test/mockAuthUsers';
import { upsertWorkItems as upsertWorkItemsMock } from '@web-api/persistence/postgres/workitems/upsertWorkItems';
import { getCasesByDocketNumbers as getCasesByDocketNumbersMock } from '@web-api/persistence/postgres/cases/getCasesByDocketNumbers';
import { CaseDeadline } from '@shared/business/entities/CaseDeadline';
import { MOCK_CASE_DEADLINE } from '@shared/test/mockCaseDeadline';
import { updateCaseAndAssociations as updateCaseAndAssociationsMock } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { getUserById as getUserByIdMock } from '@web-api/persistence/postgres/users/getUserById';
import { DbUser } from '@web-api/persistence/postgres/users/mapper';
import { getUniqueId as getUniqueIdMock } from '@shared/sharedAppContext';

const getUserById = jest.mocked(getUserByIdMock);
const getUniqueId = jest.mocked(getUniqueIdMock);
const getFeatureFlagValues = jest.mocked(getFeatureFlagValuesMock);

describe('addPaperFilingInteractor', () => {
  const getCasesByDocketNumbers = jest.mocked(getCasesByDocketNumbersMock);
  const updateCaseAndAssociations = jest.mocked(updateCaseAndAssociationsMock);
  updateCaseAndAssociations.mockImplementation(({ caseToUpdate }) =>
    Promise.resolve(caseToUpdate),
  );
  const getCaseDeadlinesByDocketNumber = jest.mocked(
    getCaseDeadlinesByDocketNumberMock,
  );
  const upsertWorkItems = upsertWorkItemsMock as jest.Mock;
  const mockClientConnectionId = '987654';
  const mockCase = { ...MOCK_CASE, leadDocketNumber: MOCK_CASE.docketNumber };
  let defaultParameters: {
    clientConnectionId: string;
    consolidatedGroupDocketNumbers: string[];
    documentStorageId: string;
    documentMetadata: DocumentMetadata;
    isSavingForLater: boolean;
  };

  beforeEach(() => {
    defaultParameters = {
      clientConnectionId: '1234',
      consolidatedGroupDocketNumbers: [MOCK_CASE.docketNumber, '300-23'],
      documentStorageId: '75f5376d-5d0c-40c5-ba23-9e61d5d702a4',
      documentMetadata: {
        docketNumber: MOCK_CASE.docketNumber,
        documentType: 'Memorandum in Support',
        documentTitle: 'Memorandum in Support',
        eventCode: 'MISP',
        filedBy: 'Test Petitioner',
        isFileAttached: true,
        isPaper: true,
      },
      isSavingForLater: false,
    };

    getUserById.mockResolvedValue(docketClerkUser as DbUser);

    getCasesByDocketNumbers.mockResolvedValue([mockCase]);

    getUniqueId.mockReturnValue('84b11743-6e24-4cf6-a982-684199e3e5ef');
  });

  it('should throw an error when the user is not authorized to add a paper filing', async () => {
    await expect(
      addPaperFilingInteractor(
        applicationContext,
        defaultParameters,
        {} as UnknownAuthUser,
      ),
    ).rejects.toThrow('Unauthorized');
  });

  it('should throw an error when the user is not found in persistence', async () => {
    getUserById.mockResolvedValueOnce(undefined);

    await expect(
      addPaperFilingInteractor(
        applicationContext,
        defaultParameters,
        mockDocketClerkUser,
      ),
    ).rejects.toThrow(
      `User not found with user id ${mockDocketClerkUser.userId}`,
    );
  });

  it('should generate documentStorageId when documentStorageId is not provided or undefined', async () => {
    defaultParameters.documentStorageId = undefined as any;

    await addPaperFilingInteractor(
      applicationContext,
      defaultParameters,
      mockDocketClerkUser,
    );

    expect(getUniqueId).toHaveBeenCalled();
    expect(getDocketEntriesByDocumentIds).not.toHaveBeenCalled();
  });

  it('should throw InvalidRequest when the supplied documentStorageId is already attached to a docket entry', async () => {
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
      addPaperFilingInteractor(
        applicationContext,
        defaultParameters,
        mockDocketClerkUser,
      ),
    ).rejects.toThrow(InvalidRequest);

    expect(getDocketEntriesByDocumentIds).toHaveBeenCalledWith({
      documentIds: [defaultParameters.documentStorageId],
    });
    expect(getUniqueId).not.toHaveBeenCalled();
  });

  it('should ignore client-supplied storage ids in documentMetadata', async () => {
    defaultParameters.documentMetadata = {
      ...defaultParameters.documentMetadata,
      documentContentsId: 'spoofed-contents-id',
      documentIdBeforeSignature: 'spoofed-before-signature-id',
      documentStorageId: 'spoofed-storage-id',
    } as any;

    await addPaperFilingInteractor(
      applicationContext,
      defaultParameters,
      mockDocketClerkUser,
    );

    const savedEntry =
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries.find(
        d => d.docketEntryId === defaultParameters.documentStorageId,
      );
    expect(savedEntry).toMatchObject({
      documentStorageId: defaultParameters.documentStorageId,
    });
    expect(savedEntry?.documentContentsId).toBeUndefined();
    expect(savedEntry?.documentIdBeforeSignature).toBeUndefined();
  });

  it('should throw an error when the documentMetadata is not provided', async () => {
    defaultParameters.documentMetadata = undefined as any;

    await expect(
      addPaperFilingInteractor(
        applicationContext,
        defaultParameters,
        mockDocketClerkUser,
      ),
    ).rejects.toThrow('Did not receive meta data for docket entry');
  });

  it('should add documents and send service emails for electronic service parties', async () => {
    const mockDocumentStorageId = 'c54ba5a9-b37b-479d-9201-067ec6e335bb';

    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: mockDocumentStorageId,
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    expect(upsertWorkItems).toHaveBeenCalled();
    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(
      applicationContext.getUseCaseHelpers().serveDocumentAndGetPaperServicePdf,
    ).toHaveBeenCalled();
    expect(
      applicationContext.getUseCaseHelpers().serveDocumentAndGetPaperServicePdf
        .mock.calls[0][0].docketEntryId,
    ).toEqual(mockDocumentStorageId);
  });

  it('should return paper service url as part of the "serve_document_complete" message when the case has paper service parties', async () => {
    const mockPdfUrl = 'www.example.com';
    mockCase.petitioners[0].serviceIndicator = SERVICE_INDICATOR_TYPES.SI_PAPER;
    applicationContext
      .getUseCaseHelpers()
      .serveDocumentAndGetPaperServicePdf.mockReturnValueOnce({
        pdfUrl: mockPdfUrl,
      });

    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message.pdfUrl,
    ).toEqual(mockPdfUrl);
  });

  it('should add documents and workItem to inbox on all cases in the group when NOT saving for later', async () => {
    getCasesByDocketNumbers.mockResolvedValueOnce([
      mockCase,
      { ...mockCase, docketNumber: '123-20' },
      { ...mockCase, docketNumber: '124-20' },
    ]);

    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: ['123-20', '124-20'],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    expect(upsertWorkItems.mock.calls[0][0].workItems).toMatchObject([
      {
        docketNumber: mockCase.docketNumber,
      },
    ]);
    expect(upsertWorkItems.mock.calls[1][0].workItems).toMatchObject([
      {
        docketNumber: '123-20',
      },
    ]);
    expect(upsertWorkItems.mock.calls[2][0].workItems).toMatchObject([
      {
        docketNumber: '124-20',
      },
    ]);
    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(
      applicationContext.getUseCaseHelpers().countPagesInDocument,
    ).toHaveBeenCalled();
  });

  it('should add documents and workItem to inbox when saving for later when a document is attached', async () => {
    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: true,
      },
      mockDocketClerkUser,
    );

    expect(upsertWorkItems.mock.calls[0][0].workItems).toMatchObject([
      {
        docketNumber: mockCase.docketNumber,
      },
    ]);
    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(
      applicationContext.getUseCaseHelpers().countPagesInDocument,
    ).toHaveBeenCalled();
  });

  it('should add documents and workItem to inbox when saving for later when a document is NOT attached', async () => {
    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: false,
          isPaper: true,
        },
        isSavingForLater: true,
      },
      mockDocketClerkUser,
    );

    expect(upsertWorkItems).toHaveBeenCalled();
    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(
      applicationContext.getUseCaseHelpers().countPagesInDocument,
    ).not.toHaveBeenCalled();
  });

  it('sets the case as blocked if the document filed is a tracked document type', async () => {
    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          category: 'Application',
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Application for Examination Pursuant to Rule 73',
          documentType: 'Application for Examination Pursuant to Rule 73',
          eventCode: 'AFE',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate,
    ).toMatchObject({
      automaticBlocked: true,
      automaticBlockedDate: expect.anything(),
      automaticBlockedReason: AUTOMATIC_BLOCKED_REASONS.pending,
    });
  });

  it('sets the case as blocked with due dates if the document filed is a tracked document type and the case has due dates', async () => {
    getCaseDeadlinesByDocketNumber.mockResolvedValue([
      new CaseDeadline(MOCK_CASE_DEADLINE),
    ]);

    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          category: 'Application',
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Application for Examination Pursuant to Rule 73',
          documentType: 'Application for Examination Pursuant to Rule 73',
          eventCode: 'AFE',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate,
    ).toMatchObject({
      automaticBlocked: true,
      automaticBlockedDate: expect.anything(),
      automaticBlockedReason: AUTOMATIC_BLOCKED_REASONS.pendingAndDueDate,
    });
  });

  it('does not send the service email if an error occurs while updating the case', async () => {
    updateCaseAndAssociations.mockRejectedValueOnce(new Error('bad!'));

    await expect(
      addPaperFilingInteractor(
        applicationContext,
        {
          clientConnectionId: mockClientConnectionId,
          consolidatedGroupDocketNumbers: [],
          documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          documentMetadata: {
            docketNumber: mockCase.docketNumber,
            documentTitle: 'Memorandum in Support',
            documentType: 'Memorandum in Support',
            eventCode: 'MISP',
            filedBy: 'Test Petitioner',
            isFileAttached: true,
            isPaper: true,
          },
          isSavingForLater: false,
        },
        mockDocketClerkUser,
      ),
    ).rejects.toThrow(new Error('bad!'));

    expect(
      applicationContext.getUseCaseHelpers().serveDocumentAndGetPaperServicePdf,
    ).not.toHaveBeenCalled();
  });

  it('should send a serve_document_complete notification with a success message when all document processing has completed', async () => {
    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: true,
      },
      mockDocketClerkUser,
    );

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0],
    ).toMatchObject({
      applicationContext: expect.anything(),
      clientConnectionId: mockClientConnectionId,
      message: expect.objectContaining({
        action: 'serve_document_complete',
        alertSuccess: {
          message: DOCUMENT_SERVED_MESSAGES.ENTRY_ADDED,
          overwritable: false,
        },
      }),
    });
  });

  it('enqueues a coversheet job and signals pendingCoversheetDocketEntryIds when the docket entry has a file attached and the user is NOT saving for later', async () => {
    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    const queueWorkCalls = (
      applicationContext.getWorkerGateway().queueWork as jest.Mock
    ).mock.calls;
    const coversheetMessages = queueWorkCalls
      .map(args => args[1]?.message)
      .filter(message => message?.type === 'ADD_COVERSHEET');
    expect(coversheetMessages).toHaveLength(1);
    expect(coversheetMessages[0].payload).toMatchObject({
      docketEntryId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      docketNumber: mockCase.docketNumber,
    });

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message.pendingCoversheetDocketEntryIds,
    ).toEqual(['c54ba5a9-b37b-479d-9201-067ec6e335bb']);
  });

  it('does not enqueue a coversheet or signal pending when the docket entry does NOT have a file attached', async () => {
    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: false,
          isPaper: true,
        },
        isSavingForLater: true,
      },
      mockDocketClerkUser,
    );

    const queueWorkCalls = (
      applicationContext.getWorkerGateway().queueWork as jest.Mock
    ).mock.calls;
    const coversheetMessages = queueWorkCalls
      .map(args => args[1]?.message)
      .filter(message => message?.type === 'ADD_COVERSHEET');
    expect(coversheetMessages).toHaveLength(0);

    expect(
      applicationContext.getNotificationGateway().sendNotificationToUser.mock
        .calls[0][0].message.pendingCoversheetDocketEntryIds,
    ).toBeUndefined();
  });

  it('should pass in an empty array for electronicParties when calling "serveDocumentAndGetPaperServicePdf" when dealing with ATP docket entry', async () => {
    const mockdocketEntryId = 'c54ba5a9-b37b-479d-9201-067ec6e335bb';

    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: mockdocketEntryId,
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'ATP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    expect(
      applicationContext.getUseCaseHelpers().serveDocumentAndGetPaperServicePdf,
    ).toHaveBeenCalled();
    expect(
      applicationContext.getUseCaseHelpers().serveDocumentAndGetPaperServicePdf
        .mock.calls[0][0].electronicParties,
    ).toEqual([]);
  });

  // Spec (coversheet-gaps/SPEC.md): the paper-service print PDF must NOT
  // include a coversheet, but the docket-record document MUST. The
  // load-bearing invariant is the call order in addPaperFilingInteractor:
  // `serveDocumentAndGetPaperServicePdf` (which composes the print PDF
  // from the doc as it exists right now — no coversheet yet) runs BEFORE
  // `enqueueAddCoversheet` (which queues the worker that prepends the
  // coversheet to the stored doc). A refactor that hoists the coversheet
  // enqueue above the paper-service generator would silently put a
  // coversheet on every printed mailing — pinning the ordering here so
  // that regression fails loudly.
  it('should generate the paper-service PDF BEFORE enqueueing the coversheet add (print has no coversheet; docket doc gains one)', async () => {
    mockCase.petitioners[0].serviceIndicator = SERVICE_INDICATOR_TYPES.SI_PAPER;
    applicationContext
      .getUseCaseHelpers()
      .serveDocumentAndGetPaperServicePdf.mockReturnValue({
        pdfUrl: 'www.example.com',
      });

    await addPaperFilingInteractor(
      applicationContext,
      {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: [],
        documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: mockCase.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: false,
      },
      mockDocketClerkUser,
    );

    const paperServiceMock = applicationContext.getUseCaseHelpers()
      .serveDocumentAndGetPaperServicePdf as jest.Mock;
    // enqueueAddCoversheet only goes out through the worker gateway —
    // queueWork is the observable boundary for the coversheet enqueue.
    const queueWorkMock = applicationContext.getWorkerGateway()
      .queueWork as jest.Mock;

    expect(paperServiceMock).toHaveBeenCalled();
    expect(queueWorkMock).toHaveBeenCalled();

    const paperServiceCallOrder = paperServiceMock.mock.invocationCallOrder[0];
    const queueWorkCallOrder = queueWorkMock.mock.invocationCallOrder[0];

    expect(paperServiceCallOrder).toBeLessThan(queueWorkCallOrder);
  });

  describe('paper-filed motion visibility', () => {
    const visibilityChangeDate = createISODateString(
      '2023-08-01',
      'yyyy-MM-dd',
    );
    const motionVisibilityChangeDate = calculateISODate({
      dateString: createISODateString(),
      howMuch: -60,
      units: 'days',
    });
    const afterMotionFilingDate = calculateISODate({
      dateString: motionVisibilityChangeDate,
      howMuch: 1,
      units: 'days',
    });
    const publicSiteUser = {
      email: '',
      entityName: 'User',
      name: '',
      role: ROLES.petitioner,
      userId: '',
    };

    beforeEach(() => {
      getFeatureFlagValues.mockResolvedValue([
        {
          name: 'entity-locking-feature-flag',
          value: {
            current: true,
          },
        },
        {
          name: 'motion-visibility-policy-change-date',
          value: {
            current: motionVisibilityChangeDate,
          },
        },
      ]);
    });

    it('should persist isPaper on a paper-filed motion and keep it non-downloadable for the public after the policy date', async () => {
      const mockPaperMotionDocumentStorageId = applicationContext.getUniqueId();

      await addPaperFilingInteractor(
        applicationContext,
        {
          clientConnectionId: mockClientConnectionId,
          consolidatedGroupDocketNumbers: [],
          documentStorageId: mockPaperMotionDocumentStorageId,
          documentMetadata: {
            docketNumber: mockCase.docketNumber,
            documentTitle: 'Motion for Continuance',
            documentType: 'Motion for Continuance',
            eventCode: 'M006',
            filedBy: 'Test Practitioner',
            isFileAttached: true,
            isPaper: true,
            receivedAt: afterMotionFilingDate,
          },
          isSavingForLater: false,
        },
        mockDocketClerkUser,
      );

      const savedCase = updateCaseAndAssociations.mock.calls[0][0]
        .caseToUpdate as RawCase;
      const savedMotion = savedCase.docketEntries.find(
        entry => entry.docketEntryId === mockPaperMotionDocumentStorageId,
      );

      expect(savedMotion).toMatchObject({
        eventCode: 'M006',
        filingDate: afterMotionFilingDate,
        isPaper: true,
      });

      const rawCase: RawCase = {
        ...savedCase,
        status: CASE_STATUS_TYPES.generalDocket,
      };

      expect(
        DocketEntry.isDownloadable(
          {
            ...savedMotion!,
            isFileAttached: true,
            processingStatus: DOCUMENT_PROCESSING_STATUS_OPTIONS.COMPLETE,
          },
          {
            isTerminalUser: false,
            motionVisibilityChangeDate,
            rawCase,
            user: publicSiteUser,
            visibilityChangeDate,
          },
        ),
      ).toEqual(false);
    });
  });

  describe('consolidated groups', () => {
    let mockConsolidatedGroupRequest;

    beforeEach(() => {
      mockConsolidatedGroupRequest = {
        clientConnectionId: mockClientConnectionId,
        consolidatedGroupDocketNumbers: ['101-90'],
        docketEntryId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentMetadata: {
          docketNumber: MOCK_LEAD_CASE_WITH_PAPER_SERVICE.docketNumber,
          documentTitle: 'Memorandum in Support',
          documentType: 'Memorandum in Support',
          eventCode: 'MISP',
          filedBy: 'Test Petitioner',
          isFileAttached: true,
          isPaper: true,
        },
        isSavingForLater: true,
      };
    });

    it('should set multiDocketedOn and originallyFiledDocketNumber on docketEntryEntity on all cases in the group', async () => {
      getCasesByDocketNumbers.mockResolvedValueOnce([
        mockCase,
        { ...mockCase, docketNumber: '123-67' },
        { ...mockCase, docketNumber: '124-67' },
      ]);
      const incomingGroupDocketNumbers = ['123-67', '124-67'];
      await addPaperFilingInteractor(
        applicationContext,
        {
          clientConnectionId: mockClientConnectionId,
          consolidatedGroupDocketNumbers: incomingGroupDocketNumbers,
          documentStorageId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          documentMetadata: {
            category: 'Application',
            docketNumber: mockCase.docketNumber,
            documentTitle: 'Application for Examination Pursuant to Rule 73',
            documentType: 'Application for Examination Pursuant to Rule 73',
            eventCode: 'AFE',
            filedBy: 'Test Petitioner',
            isFileAttached: true,
            isPaper: true,
          },
          isSavingForLater: false,
        },
        mockDocketClerkUser,
      );

      expect(updateCaseAndAssociations).toHaveBeenCalledTimes(3);
      expect(
        updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
          .docketEntries[4],
      ).toMatchObject({
        multiDocketedOn: [mockCase.docketNumber, ...incomingGroupDocketNumbers],
        originallyFiledDocketNumber: mockCase.docketNumber,
      });
      expect(
        updateCaseAndAssociations.mock.calls[1][0].caseToUpdate
          .docketEntries[4],
      ).toMatchObject({
        multiDocketedOn: [mockCase.docketNumber, ...incomingGroupDocketNumbers],
        originallyFiledDocketNumber: mockCase.docketNumber,
      });
      expect(
        updateCaseAndAssociations.mock.calls[2][0].caseToUpdate
          .docketEntries[4],
      ).toMatchObject({
        multiDocketedOn: [mockCase.docketNumber, ...incomingGroupDocketNumbers],
        originallyFiledDocketNumber: mockCase.docketNumber,
      });
    });

    it('should create a work item and add it to the document qc in progress box when the docket entry is being saved for later', async () => {
      mockConsolidatedGroupRequest.isSavingForLater = true;
      mockConsolidatedGroupRequest.consolidatedGroupDocketNumbers = ['101-90'];

      await addPaperFilingInteractor(
        applicationContext,
        mockConsolidatedGroupRequest,
        mockDocketClerkUser,
      );

      expect(updateCaseAndAssociations).toHaveBeenCalledTimes(1);
      expect(upsertWorkItems).toHaveBeenCalledTimes(1);
    });

    it('should still save only one copy of the document to s3', async () => {
      getCasesByDocketNumbers.mockResolvedValueOnce([
        MOCK_LEAD_CASE_WITH_PAPER_SERVICE,
        MOCK_CONSOLIDATED_1_CASE_WITH_PAPER_SERVICE,
        MOCK_CONSOLIDATED_2_CASE_WITH_PAPER_SERVICE,
      ] as any[]);

      const mockConsolidatedGroup = [
        MOCK_CONSOLIDATED_1_CASE_WITH_PAPER_SERVICE.docketNumber,
        MOCK_CONSOLIDATED_2_CASE_WITH_PAPER_SERVICE.docketNumber,
      ];
      mockConsolidatedGroupRequest.isSavingForLater = false;
      mockConsolidatedGroupRequest.consolidatedGroupDocketNumbers =
        mockConsolidatedGroup;

      await addPaperFilingInteractor(
        applicationContext,
        mockConsolidatedGroupRequest,
        mockDocketClerkUser,
      );

      expect(updateCaseAndAssociations).toHaveBeenCalledTimes(3);

      expect(
        applicationContext.getUseCaseHelpers()
          .serveDocumentAndGetPaperServicePdf,
      ).toHaveBeenCalledTimes(1);
    });
  });
});
