import { ALLOWLIST_FEATURE_FLAGS } from '@shared/business/entities/EntityConstants';
import { Case } from '@shared/business/entities/cases/Case';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import { NotFoundError, UnauthorizedError } from '@web-api/errors/errors';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import { ServerApplicationContext } from '@web-api/applicationContext';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { User } from '@shared/business/entities/User';
import { getCaseByDocketNumber } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';

export const getDownloadPolicyUrlInteractor = async (
  applicationContext: ServerApplicationContext,
  { docketNumber, key }: { docketNumber: string; key: string },
  authorizedUser: UnknownAuthUser,
): Promise<{ url: string }> => {
  if (!isAuthorized(authorizedUser, ROLE_PERMISSIONS.VIEW_DOCUMENTS)) {
    throw new UnauthorizedError('Unauthorized');
  }

  const caseData = await getCaseByDocketNumber({
    docketNumber,
  });

  if (!caseData.docketNumber && !caseData.entityName) {
    throw new NotFoundError(`Case ${docketNumber} was not found.`);
  }

  const caseEntity = new Case(caseData, { authorizedUser });

  if (key.includes('.pdf')) {
    if (
      caseEntity.getCaseConfirmationGeneratedPdfFileName() !== key ||
      (!caseEntity.userHasAccessToCase(authorizedUser) &&
        !User.isInternalUser(authorizedUser.role))
    ) {
      throw new UnauthorizedError('Unauthorized');
    }
  } else if (caseEntity.getCorrespondenceById({ correspondenceId: key })) {
    if (!User.isInternalUser(authorizedUser.role)) {
      throw new UnauthorizedError(UNAUTHORIZED_DOCUMENT_MESSAGE);
    }
  } else {
    let docketEntryEntity = caseEntity.getDocketEntryById({
      docketEntryId: key,
    });

    if (!docketEntryEntity) {
      docketEntryEntity = caseEntity.docketEntries.find(de => {
        return de.documentStorageId === key;
      });
    }

    if (!docketEntryEntity) {
      throw new NotFoundError(`Docket entry ${key} was not found.`);
    }

    if (!docketEntryEntity.isFileAttached) {
      throw new NotFoundError(
        `Docket entry ${key} does not have an attached file.`,
      );
    }

    key = docketEntryEntity.documentStorageId;

    const featureFlags = await applicationContext
      .getUseCases()
      .getAllFeatureFlagsInteractor(applicationContext);

    const rawDocumentVisibilityChangeDate =
      featureFlags[
        ALLOWLIST_FEATURE_FLAGS.DOCUMENT_VISIBILITY_POLICY_CHANGE_DATE.key
      ];

    const documentVisibilityChangeDate: string =
      typeof rawDocumentVisibilityChangeDate === 'string'
        ? rawDocumentVisibilityChangeDate
        : '';
    const rawMotionVisibilityChangeDate =
      featureFlags[
        ALLOWLIST_FEATURE_FLAGS.MOTION_VISIBILITY_POLICY_CHANGE_DATE.key
      ];
    const motionVisibilityChangeDate: string =
      typeof rawMotionVisibilityChangeDate === 'string'
        ? rawMotionVisibilityChangeDate
        : '';

    if (
      !DocketEntry.isDownloadable(docketEntryEntity, {
        isTerminalUser: false,
        rawCase: caseData,
        user: authorizedUser,
        visibilityChangeDate: documentVisibilityChangeDate,
        motionVisibilityChangeDate,
      })
    ) {
      throw new UnauthorizedError(UNAUTHORIZED_DOCUMENT_MESSAGE);
    }
  }

  return applicationContext.getPersistenceGateway().getDownloadPolicyUrl({
    applicationContext,
    key,
  });
};

export const UNAUTHORIZED_DOCUMENT_MESSAGE =
  'Unauthorized to view document at this time.';
