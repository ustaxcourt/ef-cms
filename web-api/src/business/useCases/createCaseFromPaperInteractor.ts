import { Case } from '@shared/business/entities/cases/Case';
import {
  CASE_TYPES_MAP,
  CreatedCaseType,
  DOCKET_ENTRY_SEALED_TO_TYPES,
  INITIAL_DOCUMENT_TYPES,
} from '@shared/business/entities/EntityConstants';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import { PaperPetition } from '@web-api/business/entities/cases/PaperPetition';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import { RawUser } from '@shared/business/entities/User';
import { ServerApplicationContext } from '@web-api/applicationContext';
import {
  InvalidRequest,
  NotFoundError,
  UnauthorizedError,
} from '@web-api/errors/errors';
import { verifyUploadedDocumentIdsAreUnused } from '@web-api/business/useCaseHelper/caseAssociation/verifyUploadedDocumentIdsAreUnused';
import {
  AuthUser,
  UnknownAuthUser,
} from '@shared/business/entities/authUser/AuthUser';
import { RawWorkItem, WorkItem } from '@shared/business/entities/WorkItem';
import { generateDocketNumber } from '@web-api/persistence/postgres/cases/generateDocketNumber';
import { replaceBracketed } from '@shared/business/utilities/replaceBracketed';
import { setServiceIndicatorsForPetitionersOnCase } from '@shared/business/utilities/setServiceIndicatorsForPetitionersOnCase';
import { upsertWorkItems } from '@web-api/persistence/postgres/workitems/upsertWorkItems';
import { CREATE_CASE_LOCK_IDENTIFIER } from '@web-api/business/useCases/createCaseInteractor';
import { getUserById } from '@web-api/persistence/postgres/users/getUserById';
import { acquireLock } from '@web-api/persistence/postgres/utils/mutex';
import { withTransaction } from '@web-api/persistence/postgres/utils/transactions';
import { CaseDTO } from '@shared/business/dto/cases/CaseDTO';
import { omit } from 'lodash';

const addPetitionDocketEntryWithWorkItemToCase = ({
  caseToAdd,
  docketEntryEntity,
  user,
}: {
  caseToAdd: Case;
  docketEntryEntity: DocketEntry;
  user: RawUser;
}): {
  workItem: WorkItem;
} => {
  const workItemEntity = new WorkItem({
    assigneeId: user.userId,
    assigneeName: user.name,
    docketEntryId: docketEntryEntity.docketEntryId,
    docketNumber: caseToAdd.docketNumber,
    inProgress: true,
    section: WorkItem.getWorkItemSectionFromUserSection({
      section: user.section,
      documentTitle: docketEntryEntity.documentTitle,
    }),
    sentBy: user.name,
    sentBySection: user.section,
    sentByUserId: user.userId,
  });

  caseToAdd.addDocketEntry(docketEntryEntity);

  return {
    workItem: workItemEntity,
  };
};

const createCaseMetadata = async (
  applicationContext: ServerApplicationContext,
  {
    applicationForWaiverOfFilingFeeFileId,
    attachmentToPetitionFileId,
    corporateDisclosureFileId,
    petitionFileId,
    petitionMetadata,
    requestForPlaceOfTrialFileId,
    stinFileId,
    user,
  }: {
    applicationForWaiverOfFilingFeeFileId?: string;
    attachmentToPetitionFileId?: string;
    corporateDisclosureFileId?: string;
    petitionFileId: string;
    petitionMetadata: CreatedCaseType;
    requestForPlaceOfTrialFileId?: string;
    stinFileId?: string;
    user: RawUser;
  },
  authorizedUser: AuthUser,
) => {
  // Docket entries and correspondence on a new case are built only from the
  // server-checked file ids above; never accept them from client metadata,
  // or they could point at documents belonging to other cases.
  const sanitizedPetitionMetadata = omit(petitionMetadata, [
    'archivedCorrespondences',
    'archivedDocketEntries',
    'correspondence',
    'docketEntries',
  ]);

  const petitionEntity = new PaperPetition(sanitizedPetitionMetadata, {
    authorizedUser,
  }).validate();

  const docketNumber = await generateDocketNumber({
    receivedAt: petitionMetadata.receivedAt,
  });

  const caseToAdd = new Case(
    {
      docketNumber,
      ...petitionEntity.toRawObject(),
      isPaper: true,
      status: petitionMetadata.status || null,
      userId: user.userId,
    },
    {
      authorizedUser,
      isNewCase: true,
    },
  );

  caseToAdd.isStjEligible = Case.isStjEligible(caseToAdd);
  caseToAdd.caseCaption = petitionEntity.caseCaption;

  const isWhistleblowerCase =
    caseToAdd.caseType === CASE_TYPES_MAP.whistleblower;

  if (isWhistleblowerCase) {
    caseToAdd.setAsSealed();
  }

  const filers = [caseToAdd.getContactPrimary().contactId];

  if (
    petitionMetadata.contactSecondary &&
    petitionMetadata.contactSecondary.name
  ) {
    filers.push(caseToAdd.getContactSecondary().contactId);
  }

  const petitionDocketEntryEntity = new DocketEntry(
    {
      createdAt: caseToAdd.receivedAt,
      docketEntryId: petitionFileId,
      documentTitle: INITIAL_DOCUMENT_TYPES.petition.documentType,
      documentType: INITIAL_DOCUMENT_TYPES.petition.documentType,
      eventCode: INITIAL_DOCUMENT_TYPES.petition.eventCode,
      filers,
      filingDate: caseToAdd.receivedAt,
      isFileAttached: true,
      isOnDocketRecord: true,
      isPaper: true,
      mailingDate: petitionEntity.mailingDate,
      receivedAt: caseToAdd.receivedAt,
    },
    { authorizedUser, petitioners: caseToAdd.petitioners },
  );

  petitionDocketEntryEntity.setFiledBy(user);

  if (isWhistleblowerCase) {
    petitionDocketEntryEntity.sealEntry({
      sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
    });
  }

  const { workItem: newWorkItem } = addPetitionDocketEntryWithWorkItemToCase({
    caseToAdd,
    docketEntryEntity: petitionDocketEntryEntity,
    user,
  });

  if (applicationForWaiverOfFilingFeeFileId) {
    const { documentTitle } =
      INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee;

    const applicationForWaiverOfFilingFeeDocketEntryEntity = new DocketEntry(
      {
        createdAt: caseToAdd.receivedAt,
        docketEntryId: applicationForWaiverOfFilingFeeFileId,
        documentTitle,
        documentType:
          INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee.documentType,
        eventCode:
          INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee.eventCode,
        filers,
        filingDate: caseToAdd.receivedAt,
        isFileAttached: true,
        isPaper: true,
        mailingDate: petitionEntity.mailingDate,
        receivedAt: caseToAdd.receivedAt,
      },
      { authorizedUser, petitioners: caseToAdd.petitioners },
    );

    applicationForWaiverOfFilingFeeDocketEntryEntity.setFiledBy(user);

    if (isWhistleblowerCase) {
      applicationForWaiverOfFilingFeeDocketEntryEntity.sealEntry({
        sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
      });
    }

    caseToAdd.addDocketEntry(applicationForWaiverOfFilingFeeDocketEntryEntity);
  }

  if (requestForPlaceOfTrialFileId) {
    const { documentTitle } = INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial;

    const requestForPlaceOfTrialDocketEntryEntity = new DocketEntry(
      {
        createdAt: caseToAdd.receivedAt,
        docketEntryId: requestForPlaceOfTrialFileId,
        documentTitle: caseToAdd.preferredTrialCity
          ? replaceBracketed(documentTitle, caseToAdd.preferredTrialCity)
          : documentTitle,
        documentType:
          INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.documentType,
        eventCode: INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.eventCode,
        filers,
        filingDate: caseToAdd.receivedAt,
        isFileAttached: true,
        isPaper: true,
        mailingDate: petitionEntity.mailingDate,
        receivedAt: caseToAdd.receivedAt,
      },
      { authorizedUser, petitioners: caseToAdd.petitioners },
    );

    requestForPlaceOfTrialDocketEntryEntity.setFiledBy(user);

    if (isWhistleblowerCase) {
      requestForPlaceOfTrialDocketEntryEntity.sealEntry({
        sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
      });
    }

    caseToAdd.addDocketEntry(requestForPlaceOfTrialDocketEntryEntity);
  }

  if (stinFileId) {
    const stinDocketEntryEntity = new DocketEntry(
      {
        createdAt: caseToAdd.receivedAt,
        docketEntryId: stinFileId,
        documentTitle: INITIAL_DOCUMENT_TYPES.stin.documentType,
        documentType: INITIAL_DOCUMENT_TYPES.stin.documentType,
        eventCode: INITIAL_DOCUMENT_TYPES.stin.eventCode,
        filers,
        filingDate: caseToAdd.receivedAt,
        index: 0,
        isFileAttached: true,
        isPaper: true,
        mailingDate: petitionEntity.mailingDate,
        receivedAt: caseToAdd.receivedAt,
      },
      { authorizedUser, petitioners: caseToAdd.petitioners },
    );

    stinDocketEntryEntity.setFiledBy(user);

    caseToAdd.addDocketEntry(stinDocketEntryEntity);
  }

  if (corporateDisclosureFileId) {
    const cdsDocketEntryEntity = new DocketEntry(
      {
        createdAt: caseToAdd.receivedAt,
        docketEntryId: corporateDisclosureFileId,
        documentTitle: INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
        documentType: INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
        eventCode: INITIAL_DOCUMENT_TYPES.corporateDisclosure.eventCode,
        filers,
        filingDate: caseToAdd.receivedAt,
        isFileAttached: true,
        isPaper: true,
        mailingDate: petitionEntity.mailingDate,
        receivedAt: caseToAdd.receivedAt,
      },
      { authorizedUser, petitioners: caseToAdd.petitioners },
    );

    cdsDocketEntryEntity.setFiledBy(user);

    if (isWhistleblowerCase) {
      cdsDocketEntryEntity.sealEntry({
        sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
      });
    }

    caseToAdd.addDocketEntry(cdsDocketEntryEntity);
  }

  if (attachmentToPetitionFileId) {
    const atpDocketEntryEntity = new DocketEntry(
      {
        createdAt: caseToAdd.receivedAt,
        docketEntryId: attachmentToPetitionFileId,
        documentTitle: INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
        documentType: INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
        eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
        filers,
        filingDate: caseToAdd.receivedAt,
        isFileAttached: true,
        isOnDocketRecord: true,
        isPaper: true,
        mailingDate: petitionEntity.mailingDate,
        receivedAt: caseToAdd.receivedAt,
      },
      { authorizedUser, petitioners: caseToAdd.petitioners },
    );

    atpDocketEntryEntity.setFiledBy(user);

    if (isWhistleblowerCase) {
      atpDocketEntryEntity.sealEntry({
        sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
      });
    }

    caseToAdd.addDocketEntry(atpDocketEntryEntity);
  }

  await applicationContext.getUseCaseHelpers().createCaseAndAssociations({
    authorizedUser,
    caseToCreate: caseToAdd.validate().toRawObject(),
  });

  return { caseToAdd, workItem: newWorkItem };
};

export const createCaseFromPaperInteractor = async (
  applicationContext: ServerApplicationContext,
  {
    applicationForWaiverOfFilingFeeFileId,
    attachmentToPetitionFileId,
    corporateDisclosureFileId,
    petitionFileId,
    petitionMetadata,
    requestForPlaceOfTrialFileId,
    stinFileId,
  }: {
    applicationForWaiverOfFilingFeeFileId?: string;
    attachmentToPetitionFileId?: string;
    corporateDisclosureFileId?: string;
    petitionFileId: string;
    petitionMetadata: CreatedCaseType;
    requestForPlaceOfTrialFileId?: string;
    stinFileId?: string;
  },
  authorizedUser: UnknownAuthUser,
): Promise<{ caseDetail: CaseDTO; workItem: RawWorkItem }> => {
  if (!isAuthorized(authorizedUser, ROLE_PERMISSIONS.START_PAPER_CASE)) {
    throw new UnauthorizedError('Unauthorized');
  }

  const user = await getUserById({ userId: authorizedUser.userId });

  if (!user) {
    throw new NotFoundError(`Could not find user ${authorizedUser.userId}`);
  }

  // Without it, DocketEntry would invent an id pointing at no stored file,
  // leaving the petition stuck in processing forever. A paper STIN is optional.
  if (!petitionFileId) {
    throw new InvalidRequest('petitionFileId is required');
  }

  await verifyUploadedDocumentIdsAreUnused({
    documentIds: [
      petitionFileId,
      applicationForWaiverOfFilingFeeFileId,
      attachmentToPetitionFileId,
      corporateDisclosureFileId,
      requestForPlaceOfTrialFileId,
      stinFileId,
    ],
  });

  const removeLockFunction = await acquireLock({
    applicationContext,
    authorizedUser,
    identifiers: [CREATE_CASE_LOCK_IDENTIFIER],
    retries: 25,
    waitTime: 500,
  });

  let caseToAdd: Case;
  let workItem: WorkItem;

  try {
    ({ caseToAdd, workItem } = await withTransaction(async () => {
      const result = await createCaseMetadata(
        applicationContext,
        {
          applicationForWaiverOfFilingFeeFileId,
          attachmentToPetitionFileId,
          corporateDisclosureFileId,
          petitionFileId,
          petitionMetadata,
          requestForPlaceOfTrialFileId,
          stinFileId,
          user,
        },
        authorizedUser,
      );

      setServiceIndicatorsForPetitionersOnCase(result.caseToAdd);

      await upsertWorkItems({
        workItems: [result.workItem.validate().toRawObject()],
      });

      return result;
    }));
  } finally {
    await removeLockFunction();
  }

  return {
    caseDetail: new CaseDTO(
      new Case(caseToAdd, { authorizedUser }).toRawObject(),
    ),
    workItem: workItem.validate().toRawObject(),
  };
};
