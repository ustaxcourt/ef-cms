import { AuthUser } from '@shared/business/entities/authUser/AuthUser';
import {
  canAllowDocumentServiceForCase,
  Case,
} from '@shared/business/entities/cases/Case';
import {
  ALLOWLIST_FEATURE_FLAGS,
  PAY_GOV_METHOD,
  PAYMENT_STATUS,
  Role,
} from '@shared/business/entities/EntityConstants';
import type { GetDetailsResponse } from '@ustaxcourt/payment-portal';
import type { ServerApplicationContext } from '@web-api/applicationContext';
import { updateCaseAndAssociations } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { createFilingFeePaidMinuteEntry } from '@web-api/business/useCases/updateCaseDetailsInteractor';
import { getCaseByDocketNumber } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { getDbReader } from '@web-api/persistence/postgres/database';
import { withLocking } from '@web-api/persistence/postgres/utils/mutex';

type PaymentUpdateOutcome = 'paid' | 'unpaid' | 'skipped';
type PaymentUpdateCounts = Record<PaymentUpdateOutcome | 'failed', number>;
type PortalTransaction = GetDetailsResponse['transactions'][number];
type TimestampedTransaction = PortalTransaction & { updatedTimestamp: string };

const hasUpdatedTimestamp = (
  transaction: PortalTransaction,
): transaction is TimestampedTransaction => !!transaction.updatedTimestamp;

const latestTransaction = (
  transactions: PortalTransaction[],
): TimestampedTransaction | undefined =>
  transactions
    .filter(hasUpdatedTimestamp)
    .sort((a, b) => b.updatedTimestamp.localeCompare(a.updatedTimestamp))[0];

const updateCasePayment = withLocking(
  async (
    applicationContext: ServerApplicationContext,
    { docketNumber }: { docketNumber: string },
  ): Promise<PaymentUpdateOutcome> => {
    const rawCase = await getCaseByDocketNumber({ docketNumber });
    const caseEntity = new Case(rawCase, { authorizedUser: undefined });
    if (caseEntity.petitionPaymentStatus !== PAYMENT_STATUS.PENDING) {
      return 'skipped';
    }
    if (!caseEntity.petitionPaymentTransactionReferenceId) {
      throw new Error('Pending petition payment has no transaction reference');
    }

    const details = await applicationContext
      .getPaymentPortalClient()
      .getTransactionDetails(applicationContext, {
        transactionReferenceId:
          caseEntity.petitionPaymentTransactionReferenceId,
      });

    if (details.paymentStatus === 'pending') {
      return 'skipped';
    }

    if (details.paymentStatus === 'failed') {
      // Only ACH payments can fail after being accepted as pending; any other
      // failed method is left for manual review.
      if (latestTransaction(details.transactions)?.paymentMethod !== 'ACH') {
        return 'skipped';
      }
      caseEntity.petitionPaymentStatus = PAYMENT_STATUS.UNPAID;
      caseEntity.petitionPaymentDate = undefined;
      caseEntity.petitionPaymentMethod = undefined;
      caseEntity.orderForFilingFee = true;
      // The failed pay.gov transaction cannot be reused; the next Pay Now
      // starts a new one.
      caseEntity.petitionPaymentTransactionReferenceId = undefined;
      await updateCaseAndAssociations({
        authorizedUser: undefined,
        caseToUpdate: caseEntity,
      });
      return 'unpaid';
    }

    const lastProcessed = latestTransaction(
      details.transactions.filter(
        transaction => transaction.transactionStatus === 'processed',
      ),
    );
    if (!lastProcessed) {
      throw new Error('Successful payment has no processed transaction');
    }
    caseEntity.petitionPaymentStatus = PAYMENT_STATUS.PAID;
    caseEntity.petitionPaymentDate = lastProcessed.updatedTimestamp;
    caseEntity.petitionPaymentMethod = PAY_GOV_METHOD;
    caseEntity.orderForFilingFee = false;
    if (canAllowDocumentServiceForCase(caseEntity)) {
      // No user is logged in, so the minute entry is filed by the petition's filer.
      const petition = caseEntity.getPetitionDocketEntry();
      if (!petition?.userId || !petition.filedByRole) {
        throw new Error('Petition filer is unknown');
      }
      const petitionFiler: AuthUser = {
        name: petition.filedBy ?? '',
        role: petition.filedByRole as Role,
        userId: petition.userId,
      };
      caseEntity.addDocketEntry(
        createFilingFeePaidMinuteEntry(caseEntity, petitionFiler),
      );
    }
    await updateCaseAndAssociations({
      authorizedUser: undefined,
      caseToUpdate: caseEntity,
    });
    return 'paid';
  },
  (_applicationContext, { docketNumber }: { docketNumber: string }) => ({
    identifiers: [`case|${docketNumber}`],
  }),
);

export const updatePendingPetitionPaymentsInteractor = async (
  applicationContext: ServerApplicationContext,
): Promise<PaymentUpdateCounts> => {
  const counts: PaymentUpdateCounts = {
    failed: 0,
    paid: 0,
    skipped: 0,
    unpaid: 0,
  };

  const featureFlags = await applicationContext
    .getUseCases()
    .getAllFeatureFlagsInteractor(applicationContext, true);
  if (
    !featureFlags[ALLOWLIST_FEATURE_FLAGS.ENABLE_PAYMENT_PORTAL_INTEGRATION.key]
  ) {
    applicationContext.logger.info(
      'Payment Portal integration is disabled; skipping petition payment updates',
    );
    return counts;
  }

  const pendingCases = await getDbReader(reader =>
    reader
      .selectFrom('dwCase')
      .where('petitionPaymentStatus', '=', PAYMENT_STATUS.PENDING)
      .where('petitionPaymentTransactionReferenceId', 'is not', null)
      .select('docketNumber')
      .execute(),
  );

  const updatedCases: { docketNumber: string; outcome: 'paid' | 'unpaid' }[] =
    [];
  const notUpdatedCases: {
    docketNumber: string;
    outcome: 'skipped' | 'failed';
  }[] = [];

  for (const { docketNumber } of pendingCases) {
    try {
      const outcome = await updateCasePayment(
        applicationContext,
        { docketNumber },
        undefined,
      );
      counts[outcome]++;
      if (outcome === 'skipped') {
        notUpdatedCases.push({ docketNumber, outcome });
      } else {
        updatedCases.push({ docketNumber, outcome });
      }
    } catch (error) {
      applicationContext.logger.error('Failed to update petition payment', {
        docketNumber,
        error,
      });
      counts.failed++;
      notUpdatedCases.push({ docketNumber, outcome: 'failed' });
    }
  }

  applicationContext.logger.info('Updated pending petition payments', {
    counts,
    notUpdatedCases,
    updatedCases,
  });

  return counts;
};
