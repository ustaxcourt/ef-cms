import { Case } from '../../../../../shared/src/business/entities/cases/Case';
import { DocketEntry } from '../../../../../shared/src/business/entities/DocketEntry';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { deleteDocketEntry } from '@web-api/persistence/postgres/docketEntries/deleteDocketEntry';
import {
  INITIAL_DOCUMENT_TYPES,
  INITIAL_DOCUMENT_TYPES_MAP,
} from '../../../../../shared/src/business/entities/EntityConstants';
import { omit } from 'lodash';

const addNewInitialFilingToCase = ({
  authorizedUser,
  caseEntity,
  currentCaseDocument,
  documentType,
  originalCaseDocument,
}) => {
  let documentToAdd: DocketEntry;

  if (originalCaseDocument) {
    documentToAdd = new DocketEntry(
      {
        ...originalCaseDocument,
        ...currentCaseDocument,
      },
      {
        authorizedUser,
        petitioners: caseEntity.petitioners,
      },
    );
  } else {
    const eventCode = Object.values(INITIAL_DOCUMENT_TYPES).find(
      dt => dt.documentType === documentType,
    )?.eventCode;

    if (!eventCode) {
      throw new Error(`No event code found for document type: ${documentType}`);
    }

    const contactSecondary = caseEntity.getContactSecondary();

    const filers = [caseEntity.getContactPrimary().contactId];
    if (contactSecondary && contactSecondary.name) {
      filers.push(contactSecondary.contactId);
    }

    documentToAdd = new DocketEntry(
      {
        ...currentCaseDocument,
        createdAt: caseEntity.receivedAt,
        eventCode,
        filers,
        filingDate: caseEntity.receivedAt,
        isFileAttached: true,
        isOnDocketRecord: eventCode !== INITIAL_DOCUMENT_TYPES.stin.eventCode,
        isPaper: true,
        mailingDate: caseEntity.mailingDate,
        receivedAt: caseEntity.receivedAt,
      },
      {
        authorizedUser,
        petitioners: caseEntity.petitioners,
      },
    );

    documentToAdd.setFiledBy(authorizedUser);
  }

  caseEntity.addDocketEntry(documentToAdd);
};

const deleteInitialFilingFromCase = async ({
  applicationContext,
  caseEntity,
  originalCaseDocument,
}) => {
  caseEntity.deleteDocketEntryById({
    docketEntryId: originalCaseDocument.docketEntryId,
  });

  await deleteDocketEntry({
    docketEntryId: originalCaseDocument.docketEntryId,
    docketNumber: caseEntity.docketNumber,
  });

  await applicationContext.getPersistenceGateway().deleteDocumentFile({
    applicationContext,
    key: originalCaseDocument.documentStorageId,
  });
};

/**
 * A document the user cannot view is never sent back in the form, so its
 * absence from the form does not mean the user removed it.
 */
const isDocketEntryVisibleToUser = ({
  authorizedUser,
  caseEntity,
  docketEntryId,
}: {
  authorizedUser: UnknownAuthUser;
  caseEntity: Case;
  docketEntryId: string;
}): boolean => {
  const caseViewedByUser = new Case(caseEntity, {
    authorizedUser,
    filtered: true,
  });

  return caseViewedByUser.docketEntries.some(
    docketEntry => docketEntry.docketEntryId === docketEntryId,
  );
};

/**
 * updateInitialFilingDocuments
 *
 * @param {object} providers providers object
 * @param {object} providers.applicationContext application context object
 * @param {object} providers.authorizedUser authorized user object
 * @param {object} providers.caseEntity case entity
 * @param {object} providers.caseToUpdate case to update
 * @returns {void}
 */
export const updateInitialFilingDocuments = async ({
  applicationContext,
  authorizedUser,
  caseEntity,
  caseToUpdate,
}) => {
  const PETITION_KEY = 'petitionFile';
  const initialDocumentTypesWithoutPetition = omit(
    INITIAL_DOCUMENT_TYPES_MAP,
    PETITION_KEY,
  );

  for (const key of Object.keys(initialDocumentTypesWithoutPetition)) {
    const documentType = INITIAL_DOCUMENT_TYPES_MAP[key];
    const originalCaseDocument = caseEntity.docketEntries.find(
      doc => doc.documentType === documentType,
    );
    const currentCaseDocument = caseToUpdate.docketEntries.find(
      doc => doc.documentType === documentType,
    );

    if (originalCaseDocument && currentCaseDocument) {
      if (
        originalCaseDocument.docketEntryId !== currentCaseDocument.docketEntryId
      ) {
        addNewInitialFilingToCase({
          authorizedUser,
          caseEntity,
          currentCaseDocument,
          documentType,
          originalCaseDocument,
        });
        await deleteInitialFilingFromCase({
          applicationContext,
          caseEntity,
          originalCaseDocument,
        });
      }
    } else if (!originalCaseDocument && currentCaseDocument) {
      addNewInitialFilingToCase({
        authorizedUser,
        caseEntity,
        currentCaseDocument,
        documentType,
        originalCaseDocument,
      });
    } else if (
      originalCaseDocument &&
      !currentCaseDocument &&
      isDocketEntryVisibleToUser({
        authorizedUser,
        caseEntity,
        docketEntryId: originalCaseDocument.docketEntryId,
      })
    ) {
      await deleteInitialFilingFromCase({
        applicationContext,
        caseEntity,
        originalCaseDocument,
      });
    }
  }
};
