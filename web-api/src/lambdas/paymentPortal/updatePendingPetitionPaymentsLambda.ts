import { applicationContext } from '@web-api/applicationContext';
import { updatePendingPetitionPaymentsInteractor } from '@web-api/business/useCases/paymentPortal/updatePendingPetitionPaymentsInteractor';
import { getSsmParameter } from '@web-api/persistence/ssm/ssmClientService';
import { getDawsonLogger } from '@web-api/utilities/logger/getDawsonLogger';

// Runs on a daily schedule in both colors; only the active color does the work.
export const handler = async (): Promise<void> => {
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

  const result =
    await updatePendingPetitionPaymentsInteractor(applicationContext);
  getDawsonLogger().info('Petition payment updates completed', result);
};
