import { Case } from '@shared/business/entities/cases/Case';
import { enqueueAddCoversheet } from '@web-api/business/useCaseHelper/coverSheet/enqueueAddCoversheet';
import { retrySettled } from '@web-api/utilities/retrySettled';
import {
  CASE_TYPES_MAP,
  CreatedCaseType,
  DOCKET_ENTRY_SEALED_TO_TYPES,
  INITIAL_DOCUMENT_TYPES,
  PETITIONS_SECTION,
  ROLES,
} from '@shared/business/entities/EntityConstants';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import { ElectronicPetition } from '@web-api/business/entities/cases/ElectronicPetition';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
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
import { WorkItem } from '@shared/business/entities/WorkItem';
import { generateDocketNumber } from '@web-api/persistence/postgres/cases/generateDocketNumber';
import { setServiceIndicatorsForPetitionersOnCase } from '@shared/business/utilities/setServiceIndicatorsForPetitionersOnCase';
import { upsertWorkItems } from '@web-api/persistence/postgres/workitems/upsertWorkItems';
import { getUserById } from '@web-api/persistence/postgres/users/getUserById';
import { acquireLock } from '@web-api/persistence/postgres/utils/mutex';
import { RawUser } from '@shared/business/entities/User';
import { cloneDeep } from 'lodash';
import { RawPrivatePractitioner } from '@shared/business/entities/PrivatePractitioner';
import { withTransaction } from '@web-api/persistence/postgres/utils/transactions';
import { CaseDTO } from '@shared/business/dto/cases/CaseDTO';

export type ElectronicCreatedCaseType = Omit<CreatedCaseType, 'trialCitiies'>;
export const CREATE_CASE_LOCK_IDENTIFIER = 'CREATE_CASE_LOCK_IDENTIFIER';

const addPetitionDocketEntryToCase = ({
  caseToAdd,
  docketEntryEntity,
  user,
}) => {
  const workItemEntity = new WorkItem({
    assigneeId: null,
    assigneeName: null,
    docketEntryId: docketEntryEntity.docketEntryId,
    docketNumber: caseToAdd.docketNumber,
    section: PETITIONS_SECTION,
    sentBy: user.name,
    sentByUserId: user.userId,
  });

  caseToAdd.addDocketEntry(docketEntryEntity);

  return workItemEntity;
};

const createCaseMetadata = async (
  applicationContext: ServerApplicationContext,
  {
    attachmentToPetitionFileIds,
    corporateDisclosureFileId,
    petitionEntity,
    petitionFileId,
    petitionMetadata,
    privatePractitioners,
    stinFileId,
    user,
  }: {
    attachmentToPetitionFileIds?: string[];
    corporateDisclosureFileId?: string;
    petitionEntity: ElectronicPetition;
    petitionFileId: string;
    petitionMetadata: any;
    privatePractitioners: RawUser[];
    stinFileId: string;
    user: RawUser;
  },
  authorizedUser: AuthUser,
) => {
  const docketNumber = await generateDocketNumber({});

  const caseToAdd = new Case(
    {
      docketNumber,
      isPaper: false,
      orderForFilingFee: true,
      ...petitionEntity.toRawObject(),
      privatePractitioners,
    },
    {
      authorizedUser,
      isNewCase: true,
    },
  );

  setServiceIndicatorsForPetitionersOnCase(caseToAdd);

  if (user.role === ROLES.petitioner) {
    caseToAdd.getContactPrimary().contactId = user.userId;
  }

  caseToAdd.isStjEligible = Case.isStjEligible(caseToAdd);
  caseToAdd.caseCaption = Case.getCaseCaption(caseToAdd);
  caseToAdd.initialCaption = caseToAdd.caseCaption;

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
      contactPrimary: caseToAdd.getContactPrimary(),
      contactSecondary: caseToAdd.getContactSecondary(),
      docketEntryId: petitionFileId,
      documentTitle: INITIAL_DOCUMENT_TYPES.petition.documentType,
      documentType: INITIAL_DOCUMENT_TYPES.petition.documentType,
      eventCode: INITIAL_DOCUMENT_TYPES.petition.eventCode,
      filers,
      filingDate: caseToAdd.createdAt,
      isFileAttached: true,
      isOnDocketRecord: true,
      originallyFiledDocketNumber: caseToAdd.docketNumber,
      privatePractitioners,
      redactionAcknowledgement: petitionEntity.petitionRedactionAcknowledgement,
    },
    { authorizedUser, petitioners: caseToAdd.petitioners },
  );

  petitionDocketEntryEntity.setFiledBy(user);

  if (isWhistleblowerCase) {
    petitionDocketEntryEntity.sealEntry({
      sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.PUBLIC,
    });
  }

  const newWorkItem = addPetitionDocketEntryToCase({
    caseToAdd,
    docketEntryEntity: petitionDocketEntryEntity,
    user,
  });

  const requestPlaceOfTrialDocketEntry = new DocketEntry(
    {
      documentTitle: `Request for Place of Trial at ${caseToAdd.preferredTrialCity}`,
      documentType: INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.documentType,
      eventCode: INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.eventCode,
      filingDate: caseToAdd.createdAt,
      isFileAttached: false,
      isOnDocketRecord: true,
      originallyFiledDocketNumber: caseToAdd.docketNumber,
      processingStatus: 'complete',
    },
    {
      authorizedUser,
      petitioners: caseToAdd.petitioners,
    },
  );

  requestPlaceOfTrialDocketEntry.setFiledBy(user);

  caseToAdd.addDocketEntry(requestPlaceOfTrialDocketEntry);

  const stinDocketEntryEntity = new DocketEntry(
    {
      contactPrimary: caseToAdd.getContactPrimary(),
      contactSecondary: caseToAdd.getContactSecondary(),
      docketEntryId: stinFileId,
      documentTitle: INITIAL_DOCUMENT_TYPES.stin.documentType,
      documentType: INITIAL_DOCUMENT_TYPES.stin.documentType,
      eventCode: INITIAL_DOCUMENT_TYPES.stin.eventCode,
      filers,
      filingDate: caseToAdd.createdAt,
      index: 0,
      isFileAttached: true,
      originallyFiledDocketNumber: caseToAdd.docketNumber,
      privatePractitioners,
    },
    { authorizedUser, petitioners: caseToAdd.petitioners },
  );

  stinDocketEntryEntity.setFiledBy(user);

  caseToAdd.addDocketEntry(stinDocketEntryEntity);

  if (corporateDisclosureFileId) {
    const cdsDocketEntryEntity = new DocketEntry(
      {
        contactPrimary: caseToAdd.getContactPrimary(),
        contactSecondary: caseToAdd.getContactSecondary(),
        docketEntryId: corporateDisclosureFileId,
        documentTitle: INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
        documentType: INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
        eventCode: INITIAL_DOCUMENT_TYPES.corporateDisclosure.eventCode,
        filers,
        filingDate: caseToAdd.createdAt,
        isFileAttached: true,
        isOnDocketRecord: true,
        originallyFiledDocketNumber: caseToAdd.docketNumber,
        privatePractitioners,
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

  if (attachmentToPetitionFileIds?.length) {
    attachmentToPetitionFileIds.forEach((atpFileId, index) => {
      const atpDocketEntryEntity = new DocketEntry(
        {
          caseType:
            petitionMetadata.hasIrsNotice &&
            petitionMetadata.irsNotices?.[index]?.caseType,
          contactPrimary: caseToAdd.getContactPrimary(),
          contactSecondary: caseToAdd.getContactSecondary(),
          docketEntryId: atpFileId,
          documentTitle:
            INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
          documentType:
            INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
          eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
          filers,
          filingDate: caseToAdd.createdAt,
          isFileAttached: true,
          isOnDocketRecord: true,
          noticeIssuedDate:
            petitionMetadata.hasIrsNotice &&
            petitionMetadata.irsNotices?.[index]?.noticeIssuedDate,
          originallyFiledDocketNumber: caseToAdd.docketNumber,
          privatePractitioners,
          redactionAcknowledgement:
            petitionEntity.irsNoticesRedactionAcknowledgement,
          taxYear:
            petitionMetadata.hasIrsNotice &&
            petitionMetadata.irsNotices?.[index]?.taxYear,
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
    });
  }

  await applicationContext.getUseCaseHelpers().createCaseAndAssociations({
    authorizedUser,
    caseToCreate: caseToAdd.validate().toRawObject(),
  });

  return { caseToAdd, workItem: newWorkItem };
};

export const createCaseInteractor = async (
  applicationContext: ServerApplicationContext,
  {
    attachmentToPetitionFileIds,
    corporateDisclosureFileId,
    petitionFileId,
    petitionMetadata,
    stinFileId,
  }: {
    attachmentToPetitionFileIds?: string[];
    corporateDisclosureFileId?: string;
    petitionFileId: string;
    petitionMetadata: any;
    stinFileId: string;
  },
  authorizedUser: UnknownAuthUser,
): Promise<CaseDTO> => {
  if (!isAuthorized(authorizedUser, ROLE_PERMISSIONS.PETITION)) {
    throw new UnauthorizedError('Unauthorized');
  }

  const user = await getUserById({ userId: authorizedUser.userId });

  if (!user) {
    throw new NotFoundError(
      `User not found with user id ${authorizedUser.userId}`,
    );
  }

  // Without these, DocketEntry would invent ids pointing at no stored file,
  // leaving the case's documents stuck in processing forever.
  if (!petitionFileId || !stinFileId) {
    throw new InvalidRequest('petitionFileId and stinFileId are required');
  }

  await verifyUploadedDocumentIdsAreUnused({
    documentIds: [
      petitionFileId,
      stinFileId,
      corporateDisclosureFileId,
      ...(attachmentToPetitionFileIds ?? []),
    ],
  });

  const petitionEntity = new ElectronicPetition(petitionMetadata).validate();

  let privatePractitioners: RawUser[] = [];
  if (user.role === ROLES.privatePractitioner) {
    const practitionerUser = cloneDeep(
      user,
    ) as unknown as RawPrivatePractitioner; // Doing a type conversion because we know in this instance their role is a private practitioner

    practitionerUser.representing = [
      petitionEntity.getContactPrimary().contactId,
    ];

    if (
      petitionMetadata.contactSecondary &&
      petitionMetadata.contactSecondary.name
    ) {
      practitionerUser.representing.push(
        petitionEntity.getContactSecondary().contactId,
      );
    }

    // remove the email from contactPrimary
    // since the practitioners array should have a service email
    // and contactEmailAddress is used as email for the petitioner
    delete petitionEntity.getContactPrimary().email;
    delete petitionEntity.getContactPrimary().serviceIndicator;

    privatePractitioners = [practitionerUser];
  }

  const removeLockFunction = await acquireLock({
    applicationContext,
    authorizedUser,
    identifiers: [CREATE_CASE_LOCK_IDENTIFIER],
    retries: 25,
    waitTime: 500,
  });

  let caseToAdd: Case;

  try {
    ({ caseToAdd } = await withTransaction(async () => {
      const result = await createCaseMetadata(
        applicationContext,
        {
          attachmentToPetitionFileIds,
          corporateDisclosureFileId,
          petitionEntity,
          petitionFileId,
          petitionMetadata,
          privatePractitioners,
          stinFileId,
          user,
        },
        authorizedUser,
      );

      await upsertWorkItems({
        workItems: [result.workItem.validate().toRawObject()],
      });

      return result;
    }));
  } finally {
    await removeLockFunction();
  }

  const coversheetDocketEntryIds = [
    petitionFileId,
    stinFileId,
    ...(corporateDisclosureFileId ? [corporateDisclosureFileId] : []),
    ...(attachmentToPetitionFileIds ?? []),
  ];

  // retrySettled (vs Promise.all) so a transient failure on one entry's
  // SQS enqueue retries instead of bubbling up immediately and leaving
  // sibling entries' enqueueAddCoversheet calls in a half-applied state.
  // enqueueAddCoversheet itself flips a permanently-failed entry to
  // ERROR_ADDING_COVERSHEET so the client poll terminates fast.
  await retrySettled(coversheetDocketEntryIds, docketEntryId =>
    enqueueAddCoversheet(applicationContext, {
      authorizedUser,
      docketEntryId,
      docketNumber: caseToAdd.docketNumber,
    }),
  );

  applicationContext.logger.info('filed a new petition', {
    docketNumber: caseToAdd.docketNumber,
  });

  return new CaseDTO(new Case(caseToAdd, { authorizedUser }).toRawObject());
};
