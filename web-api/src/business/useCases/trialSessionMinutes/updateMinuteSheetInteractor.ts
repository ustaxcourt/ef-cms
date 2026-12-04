import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import {
  InvalidRequest,
  NotFoundError,
  UnauthorizedError,
} from '@web-api/errors/errors';
import { TrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { upsertMinuteSheet } from '@web-api/persistence/postgres/minuteSheets/updateMinuteSheet';
import { getTrialSessionById } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';
import { MinuteSheet } from '@shared/business/entities/trialSessionMinutes/MinuteSheet';
import { withTransaction } from '@web-api/persistence/postgres/utils/transactions';

export const updateMinuteSheetInteractor = async (
  { docketNumber, minuteSheet, trialSessionId }: MinuteSheetUpdateBody,
  authorizedUser: UnknownAuthUser,
): Promise<
  | {
      trialSessionId: string;
      docketNumber: string;
      content: MinuteSheet;
    }
  | undefined
> => {
  if (!isAuthorized(authorizedUser, ROLE_PERMISSIONS.MANAGE_MINUTE_SHEET)) {
    throw new UnauthorizedError('Unauthorized');
  }

  const trialSession = await getTrialSessionById({ trialSessionId });

  if (!trialSession) {
    throw new NotFoundError(`Trial session ${trialSessionId} was not found.`);
  }

  if (new TrialSession(trialSession).isReporting()) {
    throw new InvalidRequest(
      'Minute sheets cannot be created for Reporting sessions.',
    );
  }

  return await withTransaction(() =>
    upsertMinuteSheet({
      minuteSheetToUpsert: {
        content: minuteSheet,
        docketNumber,
        trialSessionId,
      },
    }),
  );
};

export type MinuteSheetUpdateBody = {
  docketNumber: string;
  trialSessionId: string;
  minuteSheet: MinuteSheet;
};
