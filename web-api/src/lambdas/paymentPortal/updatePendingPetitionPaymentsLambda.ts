import { genericHandler } from '../../genericHandler';
import { getDawsonLogger } from '@web-api/utilities/logger/getDawsonLogger';
import { getSsmParameter } from '@web-api/persistence/ssm/ssmClientService';
import { updatePendingPetitionPaymentsInteractor } from '@web-api/business/useCases/paymentPortal/updatePendingPetitionPaymentsInteractor';

// The response genericHandler builds from the job's counts.
type UpdatePendingPetitionPaymentsResponse = {
  body: string;
  headers: Record<string, string>;
  statusCode: number | string;
};

// Runs on a daily schedule in both colors; only the active color does the work.
export const handler = async (
  event: Record<string, unknown>,
): Promise<UpdatePendingPetitionPaymentsResponse> => {
  const response: UpdatePendingPetitionPaymentsResponse = await genericHandler(
    event,
    async ({ applicationContext }) => {
      const activeColor = await getSsmParameter({
        applicationContext,
        parameterName: 'current-color',
      });
      if (!activeColor || !process.env.CURRENT_COLOR) {
        throw new Error('Deployment color is not configured');
      }
      if (process.env.CURRENT_COLOR !== activeColor) {
        getDawsonLogger().info(
          'Skipping petition payment updates on inactive color',
        );
        return;
      }

      // Every pending case is attempted; failures are reported once all have run.
      const result =
        await updatePendingPetitionPaymentsInteractor(applicationContext);
      getDawsonLogger().info('Petition payment updates completed', result);
      if (result.failed > 0) {
        throw new Error(
          `Failed to update ${result.failed} pending petition payment(s)`,
        );
      }
      return result;
    },
  );

  // genericHandler turns errors into an error response; an EventBridge
  // invocation must fail instead so the scheduler's failure handling runs.
  if (Number(response?.statusCode) >= 400) {
    throw new Error(`Pending petition payment update failed: ${response.body}`);
  }
  return response;
};
