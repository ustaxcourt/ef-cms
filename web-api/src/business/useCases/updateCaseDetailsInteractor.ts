import { Case } from '@shared/business/entities/cases/Case';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import {
  MINUTE_ENTRIES_MAP,
  PAYMENT_STATUS,
} from '@shared/business/entities/EntityConstants';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import { ServerApplicationContext } from '@web-api/applicationContext';
import { UnauthorizedError } from '@web-api/errors/errors';
import {
  AuthUser,
  UnknownAuthUser,
} from '@shared/business/entities/authUser/AuthUser';
import { getCaseByDocketNumber } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { updateCaseAndAssociations } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { withLocking } from '@web-api/persistence/postgres/utils/mutex';

export const createFilingFeePaidMinuteEntry = (
  caseEntity: Case,
  authorizedUser: AuthUser,
): DocketEntry => {
  const filingFeePaidEntry = new DocketEntry(
    {
      documentTitle: 'Filing Fee Paid',
      documentType: MINUTE_ENTRIES_MAP.filingFeePaid.documentType,
      eventCode: MINUTE_ENTRIES_MAP.filingFeePaid.eventCode,
      filingDate: caseEntity.petitionPaymentDate,
      isFileAttached: false,
      isOnDocketRecord: true,
      processingStatus: 'complete',
    },
    { authorizedUser },
  );

  filingFeePaidEntry.setFiledBy(authorizedUser);

  return filingFeePaidEntry;
};

export const updateCaseDetails = async (
  _applicationContext: ServerApplicationContext,
  { caseDetails, docketNumber }: { caseDetails: any; docketNumber: string },
  authorizedUser: UnknownAuthUser,
): Promise<void> => {
  if (!isAuthorized(authorizedUser, ROLE_PERMISSIONS.EDIT_CASE_DETAILS)) {
    throw new UnauthorizedError('Unauthorized for editing case details');
  }

  const allowedFields = [
    'caseType',
    'hasVerifiedIrsNotice',
    'irsNoticeDate',
    'petitionPaymentDate',
    'petitionPaymentMethod',
    'petitionPaymentStatus',
    'petitionPaymentWaivedDate',
    'preferredTrialCity',
    'procedureType',
    'remoteTrialGranted',
    'remoteTrialGrantedDate',
    'statistics',
  ];

  if (isAuthorized(authorizedUser, ROLE_PERMISSIONS.EDIT_STJ_ELIGIBILITY)) {
    allowedFields.push('isStjEligible');
  }

  const editableFields = Object.fromEntries(
    Object.entries(caseDetails).filter(
      ([key, value]) => allowedFields.includes(key) && value !== undefined,
    ),
  );

  const oldCase = await getCaseByDocketNumber({
    docketNumber,
  });
  const oldCaseClone = structuredClone(oldCase) as RawCase;

  const isPaid = editableFields.petitionPaymentStatus === PAYMENT_STATUS.PAID;
  const isWaived =
    editableFields.petitionPaymentStatus === PAYMENT_STATUS.WAIVED;
  const isPaymentStatusChanged =
    'petitionPaymentStatus' in editableFields &&
    editableFields.petitionPaymentStatus !== oldCase.petitionPaymentStatus;

  const newCaseEntity = new Case(
    {
      ...oldCase,
      ...editableFields,
      irsNoticeDate: editableFields.hasVerifiedIrsNotice
        ? editableFields.irsNoticeDate
        : undefined,
      ...('petitionPaymentStatus' in editableFields && {
        petitionPaymentDate: isPaid ? editableFields.petitionPaymentDate : null,
        petitionPaymentMethod: isPaid
          ? editableFields.petitionPaymentMethod
          : null,
        petitionPaymentWaivedDate: isWaived
          ? editableFields.petitionPaymentWaivedDate
          : null,
      }),
      // A manually set payment status takes precedence over pay.gov, so the
      // case is no longer tied to its pay.gov transaction.
      ...(isPaymentStatusChanged && {
        petitionPaymentTransactionReferenceId: null,
      }),
    },
    { authorizedUser },
  );

  if (
    oldCase.petitionPaymentStatus === PAYMENT_STATUS.UNPAID ||
    oldCase.petitionPaymentStatus === PAYMENT_STATUS.PENDING
  ) {
    if (isPaid) {
      const filingFeePaidEntry = createFilingFeePaidMinuteEntry(
        newCaseEntity,
        authorizedUser,
      );
      newCaseEntity.addDocketEntry(filingFeePaidEntry);
    } else if (isWaived) {
      const filingFeeWaivedEntry = new DocketEntry(
        {
          documentTitle: 'Filing Fee Waived',
          documentType: MINUTE_ENTRIES_MAP.filingFeeWaived.documentType,
          eventCode: MINUTE_ENTRIES_MAP.filingFeeWaived.eventCode,
          filingDate: newCaseEntity.petitionPaymentWaivedDate,
          isFileAttached: false,
          isOnDocketRecord: true,
          processingStatus: 'complete',
        },
        { authorizedUser },
      );

      filingFeeWaivedEntry.setFiledBy(authorizedUser);

      newCaseEntity.addDocketEntry(filingFeeWaivedEntry);
    }
  }

  await updateCaseAndAssociations({
    authorizedUser,
    caseToUpdate: newCaseEntity,
    oldCase: oldCaseClone,
  });
};

export const updateCaseDetailsInteractor = withLocking(
  updateCaseDetails,
  (_applicationContext, { docketNumber }) => ({
    identifiers: [`case|${docketNumber}`],
  }),
);
