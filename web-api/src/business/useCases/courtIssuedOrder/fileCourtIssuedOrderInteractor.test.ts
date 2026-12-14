import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/messages/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import { getDocketEntriesByDocumentIds } from '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocumentIds';
jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);
import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  CONTACT_TYPES,
  COUNTRY_TYPES,
  GRANT_DENY_MOTION_OPTIONS,
  MOTION_ORDER_RESPONSE_OPTIONS,
  PARTY_TYPES,
  PETITIONS_SECTION,
  ROLES,
  STATUS_REPORT_ORDER_OPTIONS,
} from '@shared/business/entities/EntityConstants';
import {
  InvalidRequest,
  ServiceUnavailableError,
} from '@web-api/errors/errors';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { fileCourtIssuedOrderInteractor } from './fileCourtIssuedOrderInteractor';
import { getMessageThreadByParentId } from '@web-api/persistence/postgres/messages/getMessageThreadByParentId';
import {
  mockDocketClerkUser,
  mockJudgeUser,
  mockPetitionerUser,
} from '@shared/test/mockAuthUsers';
import { upsertMessages } from '@web-api/persistence/postgres/messages/upsertMessages';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { updateCaseAndAssociations as updateCaseAndAssociationsMock } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { tryGetLocks as tryGetLocksMock } from '@web-api/persistence/postgres/utils/operation/tryGetLocks';
import { getUserById as getUserByIdMock } from '@web-api/persistence/postgres/users/getUserById';
import { DbUser } from '@web-api/persistence/postgres/users/mapper';

const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
const updateCaseAndAssociations = jest.mocked(updateCaseAndAssociationsMock);
const tryGetLocks = jest.mocked(tryGetLocksMock);
const getUserById = jest.mocked(getUserByIdMock);

/* eslint-disable max-lines */
describe('fileCourtIssuedOrderInteractor', () => {
  const mockUserId = applicationContext.getUniqueId();
  const caseRecord = {
    caseCaption: 'Caption',
    caseType: CASE_TYPES_MAP.whistleblower,
    createdAt: '',
    docketEntries: [
      {
        docketEntryId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        docketNumber: '45678-18',
        documentType: 'Answer',
        eventCode: 'A',
        filedBy: 'Test Petitioner',
        filedByRole: ROLES.petitioner,
        userId: mockUserId,
      },
      {
        docketEntryId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        docketNumber: '45678-18',
        documentType: 'Answer',
        eventCode: 'A',
        filedBy: 'Test Petitioner',
        filedByRole: ROLES.petitioner,
        userId: mockUserId,
      },
      {
        docketEntryId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        docketNumber: '45678-18',
        documentType: 'Answer',
        eventCode: 'A',
        filedBy: 'Test Petitioner',
        filedByRole: ROLES.petitioner,
        userId: mockUserId,
      },
    ],
    docketNumber: '45678-18',
    docketNumberWithSuffix: '45678-18W',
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
    procedureType: 'Regular',
    role: ROLES.petitioner,
    status: CASE_STATUS_TYPES.new,
    userId: 'ddd6c900-388b-4151-8014-b3378076bfb0',
  };

  beforeEach(() => {
    getUserById.mockResolvedValue({
      name: 'Emmett Lathrop "Doc" Brown, Ph.D.',
      role: ROLES.petitionsClerk,
      userId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
    } as DbUser);

    getCaseByDocketNumber.mockReturnValue(caseRecord);
  });

  it('should throw an error if not authorized', async () => {
    await expect(
      fileCourtIssuedOrderInteractor(
        applicationContext,
        {
          documentMetadata: {
            docketNumber: caseRecord.docketNumber,
            documentType: 'Order to Show Cause',
            eventCode: 'OSC',
          },
          primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        },
        mockPetitionerUser,
      ),
    ).rejects.toThrow('Unauthorized');
  });

  it('should throw InvalidRequest and not update the case when primaryDocumentFileId is already attached to a docket entry', async () => {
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
      fileCourtIssuedOrderInteractor(
        applicationContext,
        {
          documentMetadata: {
            docketNumber: caseRecord.docketNumber,
            documentType: 'Order to Show Cause',
            eventCode: 'OSC',
          },
          primaryDocumentFileId: 'existing-storage',
        },
        mockDocketClerkUser,
      ),
    ).rejects.toThrow(InvalidRequest);

    expect(getDocketEntriesByDocumentIds).toHaveBeenCalledWith({
      documentIds: ['existing-storage'],
    });
    expect(getCaseByDocketNumber).not.toHaveBeenCalled();
    expect(updateCaseAndAssociations).not.toHaveBeenCalled();
  });

  it('should ignore client-supplied storage ids in documentMetadata', async () => {
    const primaryDocumentFileId = '7d3f0a52-6b1e-4f7a-9c1d-2e8b4a6f9c10';

    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContentsId: 'spoofed-contents-id',
          documentIdBeforeSignature: 'spoofed-before-signature-id',
          documentStorageId: 'spoofed-storage-id',
          documentType: 'Order to Show Cause',
          eventCode: 'OSC',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId,
      },
      mockDocketClerkUser,
    );

    const savedEntry =
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries.find(
        d => d.docketEntryId === primaryDocumentFileId,
      );
    expect(savedEntry).toMatchObject({
      documentStorageId: primaryDocumentFileId,
    });
    expect(savedEntry?.documentContentsId).toBeUndefined();
    expect(savedEntry?.documentIdBeforeSignature).toBeUndefined();
  });

  it('should use the server-generated documentContentsId instead of one in documentMetadata', async () => {
    const primaryDocumentFileId = '7d3f0a52-6b1e-4f7a-9c1d-2e8b4a6f9c10';
    const generatedContentsId = '0e1c1c8f-5e6a-4c55-8d2a-7a1f1c2b3d4e';
    jest
      .mocked(applicationContext.getUniqueId)
      .mockReturnValue(generatedContentsId);

    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: 'some order text',
          documentContentsId: 'spoofed-contents-id',
          documentType: 'Order to Show Cause',
          eventCode: 'OSC',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId,
      },
      mockDocketClerkUser,
    );

    const savedEntry =
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries.find(
        d => d.docketEntryId === primaryDocumentFileId,
      );
    expect(savedEntry?.documentContentsId).toEqual(generatedContentsId);
  });

  it('should add order document to case', async () => {
    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentType: 'Order to Show Cause',
          eventCode: 'OSC',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(4);
  });

  it('should delete draftOrderState properties if they exists on the documentMetadata, after saving the document', async () => {
    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: {},
          documentTitle: 'Order to do anything',
          documentType: 'Order',
          draftOrderState: {
            documentContents: 'something',
            editorDelta: 'something',
            richText: 'something',
          },
          eventCode: 'O',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[3]
        .draftOrderState.documentContents,
    ).toBeUndefined();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[3]
        .draftOrderState.editorDelta,
    ).toBeUndefined();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[3]
        .draftOrderState.richText,
    ).toBeUndefined();
  });

  it('should add a generic notice document to case, set freeText to the document title, and set the document to signed', async () => {
    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: 'Notice to be nice',
          documentType: 'Notice',
          eventCode: 'NOT',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    expect(updateCaseAndAssociations).toHaveBeenCalled();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length,
    ).toEqual(4);
    const result =
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[3];
    expect(result).toMatchObject({ freeText: 'Notice to be nice' });
    expect(result.signedAt).toBeTruthy();
  });

  it('should store documentMetadata.documentContents in S3 and delete from data sent to persistence', async () => {
    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: 'I am some document contents',
          documentType: 'Order to Show Cause',
          eventCode: 'OSC',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    expect(
      applicationContext.getPersistenceGateway().saveDocumentFromLambda.mock
        .calls[0][0],
    ).toMatchObject({
      useTempBucket: false,
    });
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[3]
        .documentContents,
    ).toBeUndefined();
    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[3],
    ).toMatchObject({
      documentContentsId: expect.anything(),
      draftOrderState: {},
    });
  });

  it('should append docket number with suffix and case caption to document contents before storing', async () => {
    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: 'I am some document contents',
          documentType: 'Order to Show Cause',
          eventCode: 'OSC',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    const savedDocumentContents = JSON.parse(
      applicationContext
        .getPersistenceGateway()
        .saveDocumentFromLambda.mock.calls[0][0].document.toString(),
    ).documentContents;

    expect(savedDocumentContents).toContain(caseRecord.docketNumberWithSuffix);
    expect(savedDocumentContents).toContain(caseRecord.caseCaption);
  });

  it('should append the docket number and case caption to the document contents if document contents was defined', async () => {
    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: 'hello',
          documentType: 'Order to Show Cause',
          eventCode: 'OSC',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    const savedDocumentContents = JSON.parse(
      applicationContext
        .getPersistenceGateway()
        .saveDocumentFromLambda.mock.calls[0][0].document.toString(),
    ).documentContents;

    expect(savedDocumentContents).toEqual('hello 45678-18W Caption');
  });

  it('should add order document to most recent message if a parentMessageId is passed in', async () => {
    (getMessageThreadByParentId as jest.Mock).mockReturnValue([
      {
        caseStatus: caseRecord.status,
        caseTitle: PARTY_TYPES.petitioner,
        createdAt: '2019-03-01T21:40:46.415Z',
        docketNumber: caseRecord.docketNumber,
        docketNumberWithSuffix: caseRecord.docketNumber,
        from: 'Test Petitionsclerk',
        fromSection: PETITIONS_SECTION,
        fromUserId: '4791e892-14ee-4ab1-8468-0c942ec379d2',
        message: 'hey there',
        messageId: 'a10d6855-f3ee-4c11-861c-c7f11cba4dff',
        parentMessageId: '31687a1e-3640-42cd-8e7e-a8e6df39ce9a',
        subject: 'hello',
        to: 'Test Petitionsclerk2',
        toSection: PETITIONS_SECTION,
        toUserId: '449b916e-3362-4a5d-bf56-b2b94ba29c12',
      },
    ]);

    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: 'Order to do anything',
          documentType: 'Order',
          eventCode: 'O',
          parentMessageId: '6c1fd626-c1e1-4367-bca6-e00f9ef98cf5',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    expect(upsertMessages).toHaveBeenCalled();
    expect(
      (upsertMessages as jest.Mock).mock.calls[0][0][0].attachments,
    ).toEqual([
      {
        documentId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        documentTitle: 'Order to do anything',
      },
    ]);
  });

  it('should set isDraft to true when creating a court issued document', async () => {
    applicationContext
      .getPersistenceGateway()
      .getMessageThreadByParentId.mockReturnValue([
        {
          caseStatus: caseRecord.status,
          caseTitle: PARTY_TYPES.petitioner,
          createdAt: '2019-03-01T21:40:46.415Z',
          docketNumber: caseRecord.docketNumber,
          docketNumberWithSuffix: caseRecord.docketNumber,
          from: 'Test Petitionsclerk',
          fromSection: PETITIONS_SECTION,
          fromUserId: '4791e892-14ee-4ab1-8468-0c942ec379d2',
          message: 'hey there',
          messageId: 'a10d6855-f3ee-4c11-861c-c7f11cba4dff',
          parentMessageId: '31687a1e-3640-42cd-8e7e-a8e6df39ce9a',
          subject: 'hello',
          to: 'Test Petitionsclerk2',
          toSection: PETITIONS_SECTION,
          toUserId: '449b916e-3362-4a5d-bf56-b2b94ba29c12',
        },
      ]);

    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentTitle: 'Order to do anything',
          documentType: 'Order',
          eventCode: 'O',
          parentMessageId: '6c1fd626-c1e1-4367-bca6-e00f9ef98cf5',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    const lastDocumentIndex =
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
        .length - 1;

    const newlyFiledDocument =
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries[
        lastDocumentIndex
      ];

    expect(newlyFiledDocument).toMatchObject({
      isDraft: true,
    });
  });

  it('should throw a ServiceUnavailableError if the Case is currently locked', async () => {
    tryGetLocks.mockResolvedValueOnce([
      { successfullyLocked: false, identifier: 'abc' },
    ]);

    await expect(
      fileCourtIssuedOrderInteractor(
        applicationContext,
        {
          documentMetadata: {
            docketNumber: caseRecord.docketNumber,
            documentContents: 'I am some document contents',
            documentType: 'Order to Show Cause',
            eventCode: 'OSC',
            signedAt: '2019-03-01T21:40:46.415Z',
            signedByUserId: mockUserId,
            signedJudgeName: 'Dredd',
          },
          primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
        },
        mockDocketClerkUser,
      ),
    ).rejects.toThrow(ServiceUnavailableError);

    expect(getCaseByDocketNumber).not.toHaveBeenCalled();
  });

  it('should acquire a lock on the case', async () => {
    await fileCourtIssuedOrderInteractor(
      applicationContext,
      {
        documentMetadata: {
          docketNumber: caseRecord.docketNumber,
          documentContents: 'I am some document contents',
          documentType: 'Order to Show Cause',
          eventCode: 'OSC',
          signedAt: '2019-03-01T21:40:46.415Z',
          signedByUserId: mockUserId,
          signedJudgeName: 'Dredd',
        },
        primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
      },
      mockDocketClerkUser,
    );

    expect(tryGetLocks).toHaveBeenCalledWith(
      expect.objectContaining({
        identifiers: [`case|${caseRecord.docketNumber}`],
      }),
    );
  });

  describe('freeText', () => {
    describe('eventCode "NOT"', () => {
      it('should add order document to case and set freeText and draftOrderState.freeText to the document title if it eventCode NOT', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              docketNumber: caseRecord.docketNumber,
              documentTitle: 'Order to do anything',
              documentType: 'Order',
              draftOrderState: {},
              eventCode: 'NOT',
              signedAt: '2019-03-01T21:40:46.415Z',
              signedByUserId: mockUserId,
              signedJudgeName: 'Dredd',
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );

        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.docketEntries
            .length,
        ).toEqual(4);
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: { freeText: 'Order to do anything' },
          freeText: 'Order to do anything',
        });
      });
    });

    describe('eventCode "O"', () => {
      it('should return initialFreeText when eventCode is O and orderType is motion order response', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              docketNumber: caseRecord.docketNumber,
              dueDate: '2024-03-22',
              documentTitle: 'Test Document',
              eventCode: 'O',
              initialFreeText: 'Custom free text for motion order response',
              jurisdiction: '',
              orderType: MOTION_ORDER_RESPONSE_OPTIONS.orderType,
              strickenFromTrialSessions: false,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockJudgeUser,
        );

        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          freeText: 'Custom free text for motion order response',
        });
      });

      it('should set freeText to documentTitle when eventCode is O and orderType is grantDenyMotion', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              docketNumber: caseRecord.docketNumber,
              documentTitle: 'Order - Motion to Compel is granted',
              eventCode: 'O',
              orderType: GRANT_DENY_MOTION_OPTIONS.orderType,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockJudgeUser,
        );

        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          freeText: 'Order - Motion to Compel is granted',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly for orderType status report', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport,
              strickenFromTrialSessions: false,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );

        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText: 'Order parties by 11/05/2024 shall file a status report.',
          },
          freeText: 'Order parties by 11/05/2024 shall file a status report.',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly for orderType status report and when case is stricken from current trial session', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport,
              strickenFromTrialSessions: true,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );

        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText:
              'Order parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session.',
          },
          freeText:
            'Order parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session.',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly for orderType status report and when case is stricken from current trial session and jurisdiction is restored to general docket', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              jurisdiction:
                STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.restored,
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport,
              strickenFromTrialSessions: true,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );

        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText:
              'Order parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session. Case is no longer jurisdiction retained and is restored to the general docket.',
          },
          freeText:
            'Order parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session. Case is no longer jurisdiction retained and is restored to the general docket.',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly for orderType status report stipulated decision', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.stipulatedDecision,
              strickenFromTrialSessions: false,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );

        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText:
              'Order parties by 11/05/2024 shall file a status report or proposed stipulated decision.',
          },
          freeText:
            'Order parties by 11/05/2024 shall file a status report or proposed stipulated decision.',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly for orderType status report stipulated decision and when case is stricken from current trial session', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.stipulatedDecision,
              strickenFromTrialSessions: true,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );

        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText:
              'Order parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session.',
          },
          freeText:
            'Order parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session.',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly for orderType status report stipulated decision and when case is stricken from current trial session and jurisdiction is restored to general docket', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              jurisdiction:
                STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.restored,
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.stipulatedDecision,
              strickenFromTrialSessions: true,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );

        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText:
              'Order parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session. Case is no longer jurisdiction retained and is restored to the general docket.',
          },
          freeText:
            'Order parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session. Case is no longer jurisdiction retained and is restored to the general docket.',
        });
      });
    });

    describe('eventcode "OJR"', () => {
      it('should add order document to case and set freeText and draftOrderState.freeText correctly when order type is statusReport', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              docketNumber: caseRecord.docketNumber,
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              jurisdiction:
                STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.retained,
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport,
              strickenFromTrialSessions: true,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );
        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText:
              '. Parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session.',
          },
          freeText:
            '. Parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session.',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly when order type is statusReportStipulatedDecision and case is stricken from the current trial session', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              docketNumber: caseRecord.docketNumber,
              draftOrderState: {},
              dueDate: '2024-11-05',
              eventCode: 'O',
              jurisdiction:
                STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.retained,
              orderType:
                STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.stipulatedDecision,
              strickenFromTrialSessions: true,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );
        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText:
              '. Parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session.',
          },
          freeText:
            '. Parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session.',
        });
      });

      it('should add order document to case and set freeText and draftOrderState.freeText correctly when case is stricken from the current trial session', async () => {
        await fileCourtIssuedOrderInteractor(
          applicationContext,
          {
            documentMetadata: {
              docketNumber: caseRecord.docketNumber,
              draftOrderState: {},
              eventCode: 'O',
              jurisdiction:
                STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.retained,
              strickenFromTrialSessions: true,
            },
            primaryDocumentFileId: 'c54ba5a9-b37b-479d-9201-067ec6e335bb',
          },
          mockDocketClerkUser,
        );
        expect(getCaseByDocketNumber).toHaveBeenCalled();
        expect(
          updateCaseAndAssociations.mock.calls[0][0].caseToUpdate
            .docketEntries[3],
        ).toMatchObject({
          draftOrderState: {
            freeText: '. Case is stricken from the current trial session.',
          },
          freeText: '. Case is stricken from the current trial session.',
        });
      });
    });
  });
});
