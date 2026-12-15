import {
  IMMEDIATE_ASSOCIATION_EVENT_CODES,
  ROLES,
} from '../../../../../shared/src/business/entities/EntityConstants';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '../../../../../shared/src/authorization/authorizationClientService';
import { ServerApplicationContext } from '@web-api/applicationContext';
import { NotFoundError, UnauthorizedError } from '@web-api/errors/errors';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { getUserById } from '@web-api/persistence/postgres/users/getUserById';
import { withLocking } from '@web-api/persistence/postgres/utils/mutex';
import { RawPractitioner } from '@shared/business/entities/Practitioner';
import {
  isSealedCase,
  userIsDirectlyAssociated,
} from '@shared/business/entities/cases/Case';
import { FIRST_IRS_DOCUMENT_EVENT_CODES } from '@shared/business/entities/docketEntry/externalFilingEvents';
import { canUserFileFirstIrsFiling } from '@shared/business/utilities/canUserFileFirstIrsFiling';
import { getCaseByDocketNumber } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';

// Associates the logged-in practitioner with a case, based on a document they have already filed on it.
const submitCaseAssociationRequest = async (
  applicationContext: ServerApplicationContext,
  {
    docketNumber,
    filers = [],
  }: {
    docketNumber: string;
    filers?: string[];
  },
  authorizedUser: UnknownAuthUser,
): Promise<void> => {
  if (
    !isAuthorized(authorizedUser, ROLE_PERMISSIONS.ASSOCIATE_SELF_WITH_CASE)
  ) {
    throw new UnauthorizedError('Unauthorized');
  }

  const caseEntity = await getCaseByDocketNumber({ docketNumber });

  // The UI also calls this when an IRS practitioner already on the case files a
  // document, so return before the sealed and filing checks rather than throwing.
  if (
    userIsDirectlyAssociated({
      aCase: caseEntity,
      userId: authorizedUser.userId,
    })
  ) {
    return;
  }

  if (isSealedCase(caseEntity)) {
    throw new UnauthorizedError('Cannot self associate with a sealed case');
  }

  const user = await getUserById({ userId: authorizedUser.userId });

  if (!user) {
    throw new NotFoundError(`Could not find user ${authorizedUser.userId}`);
  }

  const isPrivatePractitioner =
    authorizedUser.role === ROLES.privatePractitioner;
  const isIrsPractitioner = authorizedUser.role === ROLES.irsPractitioner;

  const entriesFiledByUser = caseEntity.docketEntries.filter(
    entry => entry.userId === user.userId && !entry.isStricken,
  );
  const entriesOfAppearance = entriesFiledByUser.filter(entry =>
    IMMEDIATE_ASSOCIATION_EVENT_CODES.includes(entry.eventCode),
  );

  if (isPrivatePractitioner && filers) {
    if (!filers.length) {
      throw new UnauthorizedError(
        'Private practitioner must select at least one petitioner to represent',
      );
    }

    if (!entriesOfAppearance.length) {
      throw new UnauthorizedError(
        'Private practitioner must file an entry of appearance to be associated with the case',
      );
    }

    // Private practitioners must have filed a document with allowImmediateAssociation (EA, LEA, or SOC)
    // that lists every petitioner they are claiming to represent.
    const hasFiledForAllFilers = entriesOfAppearance.some(entry =>
      filers.every(filer => entry.filers?.includes(filer)),
    );

    if (!hasFiledForAllFilers) {
      throw new UnauthorizedError(
        'Private practitioner must file an entry of appearance that lists every petitioner they choose to represent',
      );
    }

    await applicationContext
      .getUseCaseHelpers()
      .associatePrivatePractitionerToCase({
        authorizedUser,
        docketNumber,
        representing: filers,
        user: user as RawPractitioner,
      });
    return;
  }

  if (isIrsPractitioner) {
    // IRS practitioners must also have filed an EA, LEA, or SOC, but it doesn't have to list specific filers.
    // If the case has no respondent yet, a non-DOJ practitioner can instead file a first IRS document (e.g. an Answer).
    const hasFiledFirstIrsDocument =
      canUserFileFirstIrsFiling(user, caseEntity) &&
      entriesFiledByUser.some(entry =>
        FIRST_IRS_DOCUMENT_EVENT_CODES.includes(entry.eventCode),
      );

    if (!entriesOfAppearance.length && !hasFiledFirstIrsDocument) {
      throw new UnauthorizedError(
        'IRS practitioner must file an entry of appearance to be associated with the case',
      );
    }

    await applicationContext
      .getUseCaseHelpers()
      .associateIrsPractitionerToCase({
        authorizedUser,
        docketNumber,
        user,
      });
  }
};

export const submitCaseAssociationRequestInteractor = withLocking(
  submitCaseAssociationRequest,
  (_applicationContext, { docketNumber }) => ({
    identifiers: [`case|${docketNumber}`],
  }),
);
