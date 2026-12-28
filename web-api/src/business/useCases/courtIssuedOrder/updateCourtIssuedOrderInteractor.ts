import { Case } from '@shared/business/entities/cases/Case';
import {
  DOCUMENT_RELATIONSHIPS,
  ORDER_TYPES,
} from '@shared/business/entities/EntityConstants';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import { NotFoundError, UnauthorizedError } from '@web-api/errors/errors';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import { ServerApplicationContext } from '@web-api/applicationContext';
import { isDraftStatusReportOrder } from '@shared/business/utilities/isDraftStatusReportOrder';
import { setOrderEventCodeAndFreeText } from '@web-api/business/useCaseHelper/docketEntry/setOrderEventCodeAndFreeText';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { get } from 'lodash';
import { getCaseByDocketNumber } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { getUserById } from '@web-api/persistence/postgres/users/getUserById';
import { updateCaseAndAssociations } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { withLocking } from '@web-api/persistence/postgres/utils/mutex';

export const updateCourtIssuedOrder = async (
  applicationContext: ServerApplicationContext,
  { docketEntryIdToEdit, documentMetadata },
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

  const caseToUpdate = await getCaseByDocketNumber({
    docketNumber,
  });

  const caseEntity = new Case(caseToUpdate, { authorizedUser });

  const currentDocument = caseEntity.getDocketEntryById({
    docketEntryId: docketEntryIdToEdit,
  });

  if (!currentDocument) {
    throw new NotFoundError('Document not found');
  }

  const orderTypeEventCodes = Object.values(ORDER_TYPES)
    .filter((orderType: any) => orderType.overrideFreeText)
    .map((d: any) => d.eventCode);

  const isStatusReportOrder = isDraftStatusReportOrder(currentDocument);

  if (isStatusReportOrder) {
    setOrderEventCodeAndFreeText(documentMetadata);
  } else if (orderTypeEventCodes.includes(documentMetadata.eventCode)) {
    documentMetadata.freeText = documentMetadata.documentTitle;
    if (documentMetadata.draftOrderState) {
      documentMetadata.draftOrderState.freeText =
        documentMetadata.documentTitle;
    }
  }

  if (documentMetadata.documentContents) {
    const { documentContentsId } = currentDocument;
    documentMetadata.documentContents += ` ${caseEntity.docketNumberWithSuffix} ${caseEntity.caseCaption}`;

    const contentToStore = {
      documentContents: documentMetadata.documentContents,
      richText: documentMetadata.draftOrderState.richText,
    };

    if (!documentContentsId) {
      throw new NotFoundError(
        `Could not find documentContentsId associated with docket entry ${currentDocument.docketEntryId} on case ${docketNumber}`,
      );
    }

    await applicationContext.getPersistenceGateway().saveDocumentFromLambda({
      document: Buffer.from(JSON.stringify(contentToStore)),
      key: documentContentsId,
      useTempBucket: false,
    });

    delete documentMetadata.documentContents;
    delete documentMetadata.draftOrderState.documentContents;
    delete documentMetadata.draftOrderState.richText;
    delete documentMetadata.draftOrderState.editorDelta;
  }

  const editableFields = {
    documentTitle: documentMetadata.documentTitle,
    documentType: isStatusReportOrder
      ? documentMetadata.documentType
      : get(documentMetadata, 'draftOrderState.documentType') ||
        documentMetadata.documentType,
    draftOrderState: documentMetadata.draftOrderState,
    eventCode: isStatusReportOrder
      ? documentMetadata.eventCode
      : get(documentMetadata, 'draftOrderState.eventCode') ||
        documentMetadata.eventCode,
    freeText: documentMetadata.freeText,
  };

  const numberOfPages = await applicationContext
    .getUseCaseHelpers()
    .countPagesInDocument({
      applicationContext,
      documentStorageId: currentDocument.documentStorageId,
    });

  const docketEntryEntity = new DocketEntry(
    {
      ...currentDocument,
      ...editableFields,
      docketEntryId: docketEntryIdToEdit,
      filedBy: user.name,
      numberOfPages,
      relationship: DOCUMENT_RELATIONSHIPS.PRIMARY,
    },
    { authorizedUser },
  );

  docketEntryEntity.setFiledBy(user);

  docketEntryEntity.setAsProcessingStatusAsCompleted();

  // we always un-sign the order document on updates because the court user will need to sign it again
  docketEntryEntity.unsignDocument();

  caseEntity.updateDocketEntry(docketEntryEntity);

  await updateCaseAndAssociations({
    authorizedUser,
    caseToUpdate: caseEntity,
  });
};

export const updateCourtIssuedOrderInteractor = withLocking(
  updateCourtIssuedOrder,
  (_applicationContext: ServerApplicationContext, { documentMetadata }) => ({
    identifiers: [`case|${documentMetadata.docketNumber}`],
  }),
);
