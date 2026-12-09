import { applicationContext } from '@web-api/applicationContext';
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
