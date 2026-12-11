import { applicationContext } from '@web-api/applicationContext';
import { getCypressPostgresDb } from 'cypress/helpers/cypressTasks/postgres/getCypressPostgresDb';
import { handler } from '@web-api/lambdas/paymentPortal/updatePendingPetitionPaymentsLambda';
import { updateSsmParameter } from '@web-api/persistence/ssm/ssmClientService';

// Local-only: invokes the update-pending-petition-payments Lambda handler as
// EventBridge would. Locally SSM is in memory, so first make this process the
// active color.
export const triggerUpdatePendingPetitionPaymentsLambda =
  async (): Promise<null> => {
    process.env.CURRENT_COLOR = 'green';
    await updateSsmParameter({
      applicationContext,
      parameterName: 'current-color',
      value: 'green',
    });
    await handler({ source: 'aws.events' });
    return null;
  };

/**
 * Local-only: waits until the payment portal reports the case's petition
 * payment as settled (no longer pending) and resolves with that status. The
 * local pay.gov test server keeps ACH payments pending for about 15 seconds.
 */
export const waitForPetitionPaymentToSettle = async ({
  docketNumber,
  maxAttempts = 30,
}: {
  docketNumber: string;
  maxAttempts?: number;
}): Promise<string> => {
  const db = await getCypressPostgresDb();
  const row = await db
    .selectFrom('dwCase')
    .select('petitionPaymentTransactionReferenceId')
    .where('docketNumber', '=', docketNumber)
    .executeTakeFirst()
    .finally(() => db.destroy());
  const transactionReferenceId = row?.petitionPaymentTransactionReferenceId;
  if (!transactionReferenceId) {
    throw new Error(`${docketNumber} has no payment transaction reference`);
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { paymentStatus } = await applicationContext
      .getPaymentPortalClient()
      .getTransactionDetails(applicationContext, { transactionReferenceId });
    if (paymentStatus !== 'pending') return paymentStatus;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(
    `Payment for ${docketNumber} was still pending after ${maxAttempts} checks`,
  );
};

/**
 * Local-only: reads the case's petition payment columns straight from
 * Postgres, so tests can check what was actually stored (for example NULL).
 */
export const getPetitionPaymentColumns = async ({
  docketNumber,
}: {
  docketNumber: string;
}): Promise<{
  petitionPaymentDate: string | null;
  petitionPaymentMethod: string | null;
  petitionPaymentStatus: string;
  petitionPaymentTransactionReferenceId: string | null;
}> => {
  const db = await getCypressPostgresDb();
  const row = await db
    .selectFrom('dwCase')
    .select([
      'petitionPaymentDate',
      'petitionPaymentMethod',
      'petitionPaymentStatus',
      'petitionPaymentTransactionReferenceId',
    ])
    .where('docketNumber', '=', docketNumber)
    .executeTakeFirstOrThrow()
    .finally(() => db.destroy());
  return {
    ...row,
    petitionPaymentDate: row.petitionPaymentDate?.toISOString() ?? null,
  };
};
