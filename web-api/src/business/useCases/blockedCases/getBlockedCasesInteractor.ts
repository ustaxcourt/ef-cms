import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import { Case } from '@shared/business/entities/cases/Case';
import { UnauthorizedError } from '@web-api/errors/errors';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import {
  BlockedCaseData,
  getBlockedCasesForTrialLocation,
} from '@web-api/persistence/postgres/cases/reports/getBlockedCasesForTrialLocation';
import { DEFAULT_FILTERED_BLOCKED_CASE_STATUSES } from '@shared/business/entities/EntityConstants';

/**
 * getBlockedCasesInteractor
 *
 * @param {object} applicationContext the application context
 * @param {object} providers the providers object
 * @param {string} providers.trialLocation the preferredTrialLocation to filter the blocked cases by
 * @returns {object} the case data
 */
export const getBlockedCasesInteractor = async (
  {
    trialLocation,
    blockedCaseFilter,
  }: {
    trialLocation: string;
    blockedCaseFilter?: typeof DEFAULT_FILTERED_BLOCKED_CASE_STATUSES;
  },
  authorizedUser: UnknownAuthUser,
): Promise<BlockedCaseData[]> => {
  if (!isAuthorized(authorizedUser, ROLE_PERMISSIONS.BLOCK_CASE)) {
    throw new UnauthorizedError('Unauthorized');
  }

  const foundCases = await getBlockedCasesForTrialLocation(
    trialLocation,
    blockedCaseFilter,
  );

  return foundCases.map(({ caseType, statistics, ...blockedCase }) => ({
    ...blockedCase,
    isStjEligible: !!(
      blockedCase.isStjEligible ??
      Case.isStjEligible({
        caseType,
        procedureType: blockedCase.procedureType,
        statistics,
      } as Case)
    ),
  }));
};
