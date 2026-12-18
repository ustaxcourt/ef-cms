import '@web-api/persistence/postgres/cases/mocks.jest';
import { getBlockedCasesInteractor } from './getBlockedCasesInteractor';
import {
  mockPetitionerUser,
  mockPetitionsClerkUser,
} from '@shared/test/mockAuthUsers';
import { getBlockedCasesForTrialLocation as getBlockedCasesForTrialLocationMock } from '@web-api/persistence/postgres/cases/reports/getBlockedCasesForTrialLocation';
import {
  CASE_TYPES_MAP,
  DEFAULT_FILTERED_BLOCKED_CASE_STATUSES,
  PROCEDURE_TYPES_MAP,
} from '@shared/business/entities/EntityConstants';

describe('getBlockedCasesInteractor', () => {
  const getBlockedCasesForTrialLocation =
    getBlockedCasesForTrialLocationMock as jest.Mock;
  it('calls search function with correct params and returns records', async () => {
    getBlockedCasesForTrialLocation.mockResolvedValue([
      {
        docketNumber: '101-20',
      },
      {
        docketNumber: '201-20',
      },
    ]);

    const results = await getBlockedCasesInteractor(
      {
        trialLocation: 'Boise, Idaho',
        blockedCaseFilter: undefined,
      },
      mockPetitionsClerkUser,
    );

    expect(getBlockedCasesForTrialLocation).toHaveBeenCalledWith(
      'Boise, Idaho',
      undefined,
    );
    expect(results).toEqual([
      {
        docketNumber: '101-20',
        isStjEligible: false,
      },
      {
        docketNumber: '201-20',
        isStjEligible: false,
      },
    ]);
  });

  it.each([
    {
      blockedCase: {
        caseType: CASE_TYPES_MAP.passport,
        isStjEligible: true,
        procedureType: PROCEDURE_TYPES_MAP.regular,
      },
      description: 'the stored value when it is true',
      expected: true,
    },
    {
      blockedCase: {
        caseType: CASE_TYPES_MAP.cdp,
        isStjEligible: false,
        procedureType: PROCEDURE_TYPES_MAP.small,
      },
      description: 'the stored value when it is false',
      expected: false,
    },
    {
      blockedCase: {
        caseType: CASE_TYPES_MAP.cdp,
        isStjEligible: null,
        procedureType: PROCEDURE_TYPES_MAP.regular,
      },
      description: 'true when no value is stored and the case type is eligible',
      expected: true,
    },
    {
      blockedCase: {
        caseType: CASE_TYPES_MAP.deficiency,
        isStjEligible: null,
        procedureType: PROCEDURE_TYPES_MAP.regular,
        statistics: [{ irsDeficiencyAmount: 40000, irsTotalPenalties: 10000 }],
      },
      description:
        'true when no value is stored and the statistics total exactly $50,000',
      expected: true,
    },
    {
      blockedCase: {
        caseType: CASE_TYPES_MAP.deficiency,
        isStjEligible: null,
        procedureType: PROCEDURE_TYPES_MAP.regular,
        statistics: [{ irsDeficiencyAmount: 40000, irsTotalPenalties: 10001 }],
      },
      description:
        'false when no value is stored and the statistics total over $50,000',
      expected: false,
    },
    {
      blockedCase: {
        caseType: CASE_TYPES_MAP.deficiency,
        isStjEligible: null,
        procedureType: PROCEDURE_TYPES_MAP.regular,
        statistics: null,
      },
      description:
        'false when no value is stored and a deficiency case has no statistics',
      expected: false,
    },
  ])(
    'should return isStjEligible as $description',
    async ({ blockedCase, expected }) => {
      getBlockedCasesForTrialLocation.mockResolvedValue([
        { docketNumber: '101-20', ...blockedCase },
      ]);

      const results = await getBlockedCasesInteractor(
        { trialLocation: 'Boise, Idaho' },
        mockPetitionsClerkUser,
      );

      expect(results).toEqual([
        {
          docketNumber: '101-20',
          isStjEligible: expected,
          procedureType: blockedCase.procedureType,
        },
      ]);
    },
  );

  it('should throw an unauthorized error if the user does not have access to blocked cases', async () => {
    let error;
    try {
      await getBlockedCasesInteractor(
        {
          trialLocation: 'Boise, Idaho',
          blockedCaseFilter: DEFAULT_FILTERED_BLOCKED_CASE_STATUSES,
        },
        mockPetitionerUser,
      );
    } catch (err) {
      error = err;
    }
    expect(error).not.toBeNull();
    expect(error.message).toContain('Unauthorized');
  });
});
