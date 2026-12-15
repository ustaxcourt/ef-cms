import { TrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import {
  SESSION_STATUS_TYPES,
  SESSION_TERMS_BY_MONTH,
  SESSION_TERMS_DICT,
  SESSION_TYPES,
  TrialSessionProceedingType,
  TrialSessionTypes,
  TRIAL_SESSION_PROCEEDING_TYPES,
  TRIAL_SESSION_SCOPE_TYPES,
} from '@shared/business/entities/EntityConstants';
import {
  createISODateString,
  FORMATS,
  formatNow,
  getJsDateFromIso,
} from '@shared/business/utilities/DateHandler';
import { getUniqueId } from '@shared/sharedAppContext';
import { getCypressPostgresDb } from './getCypressPostgresDb';
import { toKyselyNewTrialSession } from '@web-api/persistence/postgres/trialSessions/mapper';

const getTermForMonth = (month: number): string => {
  if (SESSION_TERMS_BY_MONTH.fall.includes(month)) {
    return SESSION_TERMS_DICT.FALL;
  }
  if (SESSION_TERMS_BY_MONTH.spring.includes(month)) {
    return SESSION_TERMS_DICT.SPRING;
  }
  if (SESSION_TERMS_BY_MONTH.summer.includes(month)) {
    return SESSION_TERMS_DICT.SUMMER;
  }
  if (SESSION_TERMS_BY_MONTH.winter.includes(month)) {
    return SESSION_TERMS_DICT.WINTER;
  }

  throw new Error(
    `Unable to determine the trial session term for month ${month}`,
  );
};

const normalizeSessionDate = (date: string): string => {
  const isoDateMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (isoDateMatch) {
    return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}T00:00:00.000Z`;
  }

  const slashDateMatch = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashDateMatch) {
    return createISODateString(date, FORMATS.MMDDYYYY);
  }

  throw new Error(`Invalid trial session date: ${date}`);
};

export type CypressTestTrialSessionOptions = {
  associatedSwingTrialSessionId?: string;
  endDate?: string;
  isCalendared?: boolean;
  judgeEmail?: string;
  judgeName?: string;
  maxCases?: number;
  proceedingType?: TrialSessionProceedingType;
  sessionType?: TrialSessionTypes;
  startDate: string;
  trialClerkName?: string;
  trialLocation?: string;
};

export const createTestTrialSession = async ({
  isCalendared = false,
  associatedSwingTrialSessionId,
  endDate,
  judgeEmail,
  judgeName = 'Cohen',
  maxCases = 10,
  proceedingType = TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
  sessionType = SESSION_TYPES.hybrid,
  startDate,
  trialClerkName = 'Test trialclerk1',
  trialLocation = 'Anchorage, Alaska',
}: CypressTestTrialSessionOptions): Promise<{ trialSessionId: string }> => {
  const dbConnection = await getCypressPostgresDb();

  try {
    let judgeQuery = dbConnection
      .selectFrom('dwUser')
      .select(['name', 'userId']);
    judgeQuery = judgeEmail
      ? judgeQuery.where('email', '=', judgeEmail)
      : judgeQuery.where('name', '=', judgeName);
    const judge = await judgeQuery.executeTakeFirst();

    if (!judge) {
      throw new Error(`Unable to find test judge ${judgeEmail ?? judgeName}`);
    }

    const trialClerk = await dbConnection
      .selectFrom('dwUser')
      .select(['name', 'userId'])
      .where('name', '=', trialClerkName)
      .executeTakeFirst();

    if (!trialClerk) {
      throw new Error(`Unable to find test trial clerk ${trialClerkName}`);
    }

    const normalizedStartDate = normalizeSessionDate(startDate);
    const normalizedEndDate = endDate
      ? normalizeSessionDate(endDate)
      : normalizedStartDate;
    const month = Number(normalizedStartDate.slice(5, 7));
    const term = getTermForMonth(month);
    const trialSessionId = getUniqueId();
    const rawTrialSession = new TrialSession({
      caseOrder: [],
      createdAt: formatNow(FORMATS.ISO),
      entityName: 'TrialSession',
      estimatedEndDate: normalizedEndDate,
      hasNottBeenServed: false,
      isCalendared,
      judge: {
        name: judgeName,
        userId: judge.userId,
      },
      maxCases,
      proceedingType,
      sessionScope: TRIAL_SESSION_SCOPE_TYPES.locationBased,
      sessionStatus: SESSION_STATUS_TYPES.open,
      sessionType,
      startDate: normalizedStartDate,
      term,
      termYear: normalizedStartDate.slice(0, 4),
      trialLocation,
      trialSessionId,
      address1: '429 Birdhouse Dr.',
      city: 'Cleveland',
      courthouseName: 'a courthouse',
      postalCode: '33333',
      state: 'TN',
      chambersPhoneNumber: '555-555-5555',
      trialClerk: {
        name: trialClerk.name,
        userId: trialClerk.userId,
      },
      ...(associatedSwingTrialSessionId
        ? {
            swingSession: true,
            swingSessionId: associatedSwingTrialSessionId,
          }
        : {}),
    }).validate();

    await dbConnection
      .insertInto('dwTrialSession')
      .values(toKyselyNewTrialSession(rawTrialSession.toRawObject()))
      .execute();

    return { trialSessionId };
  } finally {
    await dbConnection.destroy();
  }
};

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
