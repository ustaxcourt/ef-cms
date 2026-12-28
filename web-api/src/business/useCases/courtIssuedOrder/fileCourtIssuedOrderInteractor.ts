import { DOCUMENT_RELATIONSHIPS } from '@shared/business/entities/EntityConstants';
import { Case } from '@shared/business/entities/cases/Case';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import { Message } from '@shared/business/entities/Message';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import { ServerApplicationContext } from '@web-api/applicationContext';
import { NotFoundError, UnauthorizedError } from '@web-api/errors/errors';
import { verifyUploadedDocumentIdsAreUnused } from '@web-api/business/useCaseHelper/caseAssociation/verifyUploadedDocumentIdsAreUnused';
import { setOrderEventCodeAndFreeText } from '@web-api/business/useCaseHelper/docketEntry/setOrderEventCodeAndFreeText';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { getCaseByDocketNumber } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { getMessageThreadByParentId } from '@web-api/persistence/postgres/messages/getMessageThreadByParentId';
import { orderBy, some } from 'lodash';
import { getUserById } from '@web-api/persistence/postgres/users/getUserById';
import { updateCaseAndAssociations } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { withLocking } from '@web-api/persistence/postgres/utils/mutex';
import { upsertMessages } from '@web-api/persistence/postgres/messages/upsertMessages';
import { withTransaction } from '@web-api/persistence/postgres/utils/transactions';

export const fileCourtIssuedOrder = async (
  applicationContext: ServerApplicationContext,
  {
    documentMetadata,
    primaryDocumentFileId,
  }: { documentMetadata: any; primaryDocumentFileId: string },
  authorizedUser: UnknownAuthUser,
): Promise<void> => {
  const { docketNumber } = documentMetadata;

  if (!isAuthorized(authorizedUser, ROLE_PERMISSIONS.COURT_ISSUED_DOCUMENT)) {
    throw new UnauthorizedError('Unauthorized');
  }

  const user = await getUserById({ userId: authorizedUser.userId });

  if (!user) {
    throw new NotFoundError(`Could not find user ${authorizedUser.userId}`);
  }

  await verifyUploadedDocumentIdsAreUnused({
    documentIds: [primaryDocumentFileId],
  });

  const caseToUpdate = await getCaseByDocketNumber({
    docketNumber,
    includeConsolidatedCases: false,
  });
  const caseEntity = new Case(caseToUpdate, { authorizedUser });

  setOrderEventCodeAndFreeText(documentMetadata);

  let documentContentsId: string | undefined;
  let contentToStore:
    { documentContents: string; richText: string | undefined } | undefined;

  if (documentMetadata.documentContents) {
    documentMetadata.documentContents += ` ${caseEntity.docketNumberWithSuffix} ${caseEntity.caseCaption}`;

    documentContentsId = applicationContext.getUniqueId();

    contentToStore = {
      documentContents: documentMetadata.documentContents,
      richText: documentMetadata.draftOrderState
        ? documentMetadata.draftOrderState.richText
        : undefined,
    };

    if (documentMetadata.draftOrderState) {
      delete documentMetadata.draftOrderState.documentContents;
      delete documentMetadata.draftOrderState.richText;
      delete documentMetadata.draftOrderState.editorDelta;
    }

    delete documentMetadata.documentContents;
    documentMetadata.documentContentsId = documentContentsId;
  }

  const docketEntryEntity = new DocketEntry(
    {
      ...documentMetadata,
      draftOrderState: {
        ...documentMetadata.draftOrderState,
        orderType: documentMetadata.orderType,
      },
      docketEntryId: primaryDocumentFileId,
      documentContentsId,
      documentIdBeforeSignature: undefined,
      documentStorageId: primaryDocumentFileId,
      documentType: documentMetadata.documentType,
      filedBy: user.name,
      isDraft: true,
      isFileAttached: true,
      relationship: DOCUMENT_RELATIONSHIPS.PRIMARY,
    },
    { authorizedUser },
  );

  docketEntryEntity.setFiledBy(user);

  docketEntryEntity.setAsProcessingStatusAsCompleted();

  caseEntity.addDocketEntry(docketEntryEntity);

  if (documentContentsId !== undefined && contentToStore !== undefined) {
    const capturedId = documentContentsId;
    const capturedContent = contentToStore;
    await applicationContext.getPersistenceGateway().saveDocumentFromLambda({
      contentType: 'application/json',
      document: Buffer.from(JSON.stringify(capturedContent)),
      key: capturedId,
      useTempBucket: false,
    });
  }

  await withTransaction(async () => {
    await updateCaseAndAssociations({
      authorizedUser,
      caseToUpdate: caseEntity,
    });

    if (documentMetadata.parentMessageId) {
      const messages = await getMessageThreadByParentId({
        parentMessageId: documentMetadata.parentMessageId,
      });

      const mostRecentMessage = orderBy(messages, 'createdAt', 'desc')[0];

      const messageEntity = new Message(mostRecentMessage).validate();

      const isAttached = some(
        messageEntity.attachments,
        attachment => attachment.documentId === docketEntryEntity.docketEntryId,
      );

      if (!isAttached) {
        messageEntity.addAttachment({
          documentId: docketEntryEntity.docketEntryId,
          documentTitle: docketEntryEntity.documentTitle,
        });
      }

      await upsertMessages([messageEntity.validate().toRawObject()]);
    }
  });
};

export const fileCourtIssuedOrderInteractor = withLocking(
  fileCourtIssuedOrder,
  (_applicationContext: ServerApplicationContext, { documentMetadata }) => ({
    identifiers: [`case|${documentMetadata.docketNumber}`],
  }),
);
