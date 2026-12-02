import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { Case } from '@shared/business/entities/cases/Case';
import {
  InvalidRequest,
  NotFoundError,
  UnauthorizedError,
} from '@web-api/errors/errors';
import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import { ServerApplicationContext } from '@web-api/applicationContext';
import {
  ALLOWLIST_FEATURE_FLAGS,
  HIGH_PRIORITY_SUFFIXES,
  REPORTING_CALENDAR_DEADLINE_DESCRIPTION,
} from '@shared/business/entities/EntityConstants';
import { CaseDeadline } from '@shared/business/entities/CaseDeadline';
import {
  TCaseOrder,
  TrialSession,
} from '@shared/business/entities/trialSessions/TrialSession';
import { isEmpty, flatten, partition, uniq } from 'lodash';
import { settlePromises } from '@web-api/utilities/settlePromises';
import { upsertCases } from '@web-api/persistence/postgres/cases/upsertCases';
import { updateDeadlinesForCasesToCalendar } from '@web-api/persistence/postgres/caseDeadlines/trialSessionCalendarInteractorUtils';
import { acquireLock } from '@web-api/persistence/postgres/utils/mutex';
import { getEligibleCasesForTrialSession } from '@web-api/persistence/postgres/cases/getEligibleCasesForTrialSession';
import { getTrialSessionById } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';
import { getCalendaredCasesForTrialSession } from '@web-api/persistence/postgres/trialSessions/getCalendaredCasesForTrialSession';
import { updateTrialSession } from '@web-api/persistence/postgres/trialSessions/updateTrialSession';
import { createOrUpdateTrialSessionCases } from '@web-api/persistence/postgres/trialSessions/createOrUpdateTrialSessionCases';
import { deleteCasesFromTrialSession } from '@web-api/persistence/postgres/trialSessions/deleteCasesFromTrialSession';
import { withTransaction } from '@web-api/persistence/postgres/utils/transactions';
import { updateCaseAutomaticBlock } from '@web-api/business/useCaseHelper/automaticBlock/updateCaseAutomaticBlock';
import { getFeatureFlagValue } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValue';
import { upsertCaseDeadlines } from '@web-api/persistence/postgres/caseDeadlines/upsertCaseDeadlines';

const assertReportingCalendarsEnabled = async (): Promise<void> => {
  const isReportingCalendarsEnabled = await getFeatureFlagValue<boolean>(
    ALLOWLIST_FEATURE_FLAGS.REPORTING_CALENDARS.key,
  );

  if (!isReportingCalendarsEnabled) {
    throw new InvalidRequest('Setting a Reporting calendar is not enabled.');
  }
};

// The documents served when a calendar is set are built from these fields, so
// they are enforced here and not only in the client.
const assertCanSetAsCalendared = (trialSessionEntity: TrialSession): void => {
  if (!trialSessionEntity.canSetAsCalendared()) {
    throw new InvalidRequest(
      `The following are required to set a calendar: ${trialSessionEntity.getEmptyFields().join(', ')}.`,
    );
  }
};

const getTrialSessionEntity = async (
  trialSessionId: string,
): Promise<TrialSession> => {
  const trialSession = await getTrialSessionById({
    trialSessionId,
  });

  if (!trialSession) {
    throw new NotFoundError(`Trial session ${trialSessionId} was not found.`);
  }

  return new TrialSession(trialSession);
};

export const setTrialSessionCalendarInteractor = async (
  applicationContext: ServerApplicationContext,
  {
    clientConnectionId,
    trialSessionId,
  }: { trialSessionId: string; clientConnectionId: string },
  authorizedUser: UnknownAuthUser,
): Promise<void> => {
  let docketNumbersToLock: string[] = [];
  // default to no-op in case error is thrown before acquireLock is called
  let removeLockFunction: () => Promise<void> = async () => {};
  let removeSessionLockFunction: () => Promise<void> = async () => {};

  try {
    if (
      !isAuthorized(authorizedUser, ROLE_PERMISSIONS.SET_TRIAL_SESSION_CALENDAR)
    ) {
      throw new UnauthorizedError('Unauthorized');
    }

    let trialSessionEntity = await getTrialSessionEntity(trialSessionId);
    if (trialSessionEntity.isReporting()) {
      await assertReportingCalendarsEnabled();

      // Setting a Reporting calendar creates a deadline for each case, so the session is
      // locked and read again to keep a repeated request from creating the deadlines twice.
      removeSessionLockFunction = await acquireLock({
        applicationContext,
        authorizedUser,
        identifiers: [`trial-session|${trialSessionId}`],
      });
      trialSessionEntity = await getTrialSessionEntity(trialSessionId);
      if (trialSessionEntity.isCalendared) {
        throw new InvalidRequest('This Reporting calendar is already set.');
      }
    }
    assertCanSetAsCalendared(trialSessionEntity);
    trialSessionEntity.setAsCalendared();
    trialSessionEntity.validate();

    // We will get cases already associated with the trial session as well as cases that are eligible
    const manuallyAddedCases = await getCalendaredCasesForTrialSession({
      trialSessionId,
    });

    // Manually added cases are already on the caseOrder, so if they have not been QCed we have to remove them
    const [manuallyAddedQcCompleteCases, manuallyAddedQcIncompleteCases] =
      partition(
        // TODO Add extra filter here for hearings for data safety
        manuallyAddedCases,
        manualCase =>
          manualCase.qcCompleteForTrial &&
          manualCase.qcCompleteForTrial[trialSessionId] === true,
      );

    const eligibleCases = (
      await getEligibleCasesForTrialSession({
        sessionType: trialSessionEntity.getCaseProcedureForTrial(),
        trialCity: trialSessionEntity.trialLocation!,
      })
    )
      .filter(
        eligibleCase =>
          eligibleCase.qcCompleteForTrial &&
          eligibleCase.qcCompleteForTrial[trialSessionId] === true,
      )
      .sort((a, b) => {
        const aSuffixIsHighPriority =
          a.docketNumberSuffix &&
          HIGH_PRIORITY_SUFFIXES.includes(a.docketNumberSuffix);
        const bSuffixIsHighPriority =
          b.docketNumberSuffix &&
          HIGH_PRIORITY_SUFFIXES.includes(b.docketNumberSuffix);

        if (aSuffixIsHighPriority && !bSuffixIsHighPriority) return -1;
        if (!aSuffixIsHighPriority && bSuffixIsHighPriority) return 1;

        return 0;
      })
      .splice(
        0,
        (trialSessionEntity?.maxCases || 0) -
          manuallyAddedQcCompleteCases.length,
      );

    docketNumbersToLock = uniq(
      flatten([
        eligibleCases.map(({ docketNumber }) => docketNumber),
        manuallyAddedQcCompleteCases.map(({ docketNumber }) => docketNumber),
        manuallyAddedQcIncompleteCases.map(({ docketNumber }) => docketNumber),
      ]),
    );

    // We are about to kick off a bunch of promises. If any of them fails, case data can get into an inconsistent state.
    // We therefore validate cases beforehand.
    [
      ...eligibleCases,
      ...manuallyAddedQcCompleteCases,
      ...manuallyAddedQcIncompleteCases,
    ].forEach(c => new Case(c, { authorizedUser }).validate());

    removeLockFunction = await acquireLock({
      applicationContext,
      authorizedUser,
      identifiers: docketNumbersToLock.map(item => `case|${item}`),
    });

    const manuallyAddedQcCompleteCaseEntities = await Promise.all(
      manuallyAddedQcCompleteCases.map(async c => {
        const theCase = new Case(c, { authorizedUser });
        theCase.setAsCalendared(trialSessionEntity);
        await updateCaseAutomaticBlock({
          caseEntity: theCase,
          hasCaseDeadline: false,
        });
        return theCase.validate().toRawObject();
      }),
    );

    const caseOrdersToDelete: TCaseOrder[] = [];

    const calendaredEligibleCases = await Promise.all(
      eligibleCases.map(async c => {
        const theCase = new Case(c, { authorizedUser });
        theCase.setAsCalendared(trialSessionEntity);
        await updateCaseAutomaticBlock({
          caseEntity: theCase,
          hasCaseDeadline: false,
        });
        return theCase;
      }),
    );

    // caseOrder drives the trial calendar sequence, so it is built in a synchronous
    // pass rather than from within the concurrent map above.
    const caseOrdersToAdd: TCaseOrder[] = calendaredEligibleCases.map(theCase =>
      trialSessionEntity.addCaseToCalendar(theCase),
    );

    const eligibleCaseEntities = calendaredEligibleCases.map(theCase =>
      theCase.validate().toRawObject(),
    );

    const manuallyAddedQcIncompleteCaseEntities = await Promise.all(
      manuallyAddedQcIncompleteCases.map(async c => {
        const theCase = new Case(c, { authorizedUser });
        theCase.removeFromTrialWithAssociatedJudge();
        await updateCaseAutomaticBlock({ caseEntity: theCase });
        caseOrdersToDelete.push(
          trialSessionEntity.deleteCaseFromCalendar({
            docketNumber: theCase.docketNumber,
          })!,
        );
        return theCase.validate().toRawObject();
      }),
    );

    const caseEntitiesToCalendar = [
      ...manuallyAddedQcCompleteCaseEntities,
      ...eligibleCaseEntities,
    ];

    // We will remove from any association with the trial session for cases that are not yet QCed
    const caseEntitiesToNotCalendar = [
      ...manuallyAddedQcIncompleteCaseEntities,
    ];

    // Each case on a Reporting calendar gets a deadline for its Pretrial Memorandum on the session due date
    const pretrialMemorandumDeadlines = trialSessionEntity.isReporting()
      ? caseEntitiesToCalendar.map(calendaredCase =>
          new CaseDeadline({
            associatedJudge: calendaredCase.associatedJudge,
            associatedJudgeId: calendaredCase.associatedJudgeId,
            deadlineDate: trialSessionEntity.startDate,
            description: REPORTING_CALENDAR_DEADLINE_DESCRIPTION,
            docketNumber: calendaredCase.docketNumber,
            leadDocketNumber: calendaredCase.leadDocketNumber,
            trialSessionId,
          })
            .validate()
            .toRawObject(),
        )
      : [];

    await withTransaction(async () => {
      const updatesToPersist: Promise<unknown>[] = [
        upsertCases([...caseEntitiesToCalendar, ...caseEntitiesToNotCalendar]),
        createOrUpdateTrialSessionCases({
          trialSessionCases: caseOrdersToAdd.map(TCO => ({
            caseOrder: TCO,
            trialSessionId,
            docketNumber: TCO.docketNumber,
            isHearing: false,
          })),
        }),
        deleteCasesFromTrialSession({
          trialSessionId,
          docketNumbers: caseOrdersToDelete.map(CO => CO.docketNumber),
        }),
      ];

      if (!isEmpty(caseEntitiesToCalendar)) {
        updatesToPersist.push(
          // We may need to update related deadlines for newly calendared cases depending on the trial session judge.
          // TODO: These updates should NOT be done here. Instead, we should remove associatedJudge and associatedJudgeId from dwCaseDeadline and dwWorkItem and reference these columns on dwCase.
          updateDeadlinesForCasesToCalendar({
            casesToCalendar: caseEntitiesToCalendar,
            trialSessionEntity,
          }),
        );
      }

      if (!isEmpty(pretrialMemorandumDeadlines)) {
        updatesToPersist.push(upsertCaseDeadlines(pretrialMemorandumDeadlines));
      }

      // Persist all case updates
      await settlePromises(updatesToPersist);

      // Persist the update to the trial session itself
      await updateTrialSession({
        trialSessionToUpdate: trialSessionEntity.validate().toRawObject(),
      });
    });

    await applicationContext.getNotificationGateway().sendNotificationToUser({
      applicationContext,
      clientConnectionId,
      message: {
        action: 'set_trial_session_calendar_complete',
        trialSessionId,
      },
      userId: authorizedUser.userId,
    });
  } catch (error: any) {
    applicationContext.logger.error(
      `Error setting trial session calendar for trialSessionId: ${trialSessionId}`,
    );
    applicationContext.logger.error(error);
    await applicationContext.getNotificationGateway().sendNotificationToUser({
      applicationContext,
      clientConnectionId,
      message: {
        action: 'set_trial_session_calendar_error',
        message: `Error setting trial session calendar: ${error?.message}`,
      },
      userId: authorizedUser?.userId || '',
    });
  } finally {
    await Promise.all([removeLockFunction(), removeSessionLockFunction()]);
  }
};
