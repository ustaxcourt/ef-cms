import { AuthUser } from '@shared/business/entities/authUser/AuthUser';
import { createApplicationContext } from '../../applicationContext';
import { getDawsonLogger } from '@web-api/utilities/logger/getDawsonLogger';
import { sealInLowerEnvironment } from '@web-api/business/useCaseHelper/sealInLowerEnvironment';
import type { SNSEvent } from 'aws-lambda';

/**
 * used for retroactively sealing a case in a lower environment after it is sealed in the Production environment
 *
 * @param {object} event the AWS event object received that includes any messages from our SNS subscription
 * @returns {Promise<void[]>} the response to the topic
 */
export const sealInLowerEnvironmentLambda = async (
  event: SNSEvent,
): Promise<void[]> => {
  const applicationContext = createApplicationContext();

  const user: AuthUser = {
    email: 'system@ustc.gov',
    name: 'ustc automated system',
    role: 'docketclerk',
    userId: applicationContext.getUniqueId(),
  };

  getDawsonLogger().addUser({ user });

  const records = event.Records.map(record => ({
    ...JSON.parse(record.Sns.Message),
  }));

  return await sealInLowerEnvironment(applicationContext, records, user);
};
