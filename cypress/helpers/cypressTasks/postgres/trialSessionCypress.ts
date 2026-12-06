import { getJsDateFromIso } from '@shared/business/utilities/DateHandler';
import { getCypressPostgresDb } from './getCypressPostgresDb';

export const updateTestTrialSessionStartDate = async ({
  docketNumber,
  startDate,
  trialSessionId,
}: {
  docketNumber?: string;
  startDate: string;
  trialSessionId: string;
}): Promise<null> => {
  const dbConnection = await getCypressPostgresDb();

  try {
    await dbConnection.transaction().execute(async transaction => {
      const sessionUpdate = await transaction
        .updateTable('dwTrialSession')
        .set({ startDate: getJsDateFromIso(startDate) })
        .where('trialSessionId', '=', trialSessionId)
        .executeTakeFirst();

      if (Number(sessionUpdate.numUpdatedRows) !== 1) {
        throw new Error(
          `Unable to update test trial session ${trialSessionId}`,
        );
      }

      if (docketNumber) {
        const caseUpdate = await transaction
          .updateTable('dwCase')
          .set({ trialDate: getJsDateFromIso(startDate) })
          .where('docketNumber', '=', docketNumber)
          .executeTakeFirst();

        if (Number(caseUpdate.numUpdatedRows) !== 1) {
          throw new Error(`Unable to update test case ${docketNumber}`);
        }
      }
    });

    return null;
  } finally {
    await dbConnection.destroy();
  }
};
