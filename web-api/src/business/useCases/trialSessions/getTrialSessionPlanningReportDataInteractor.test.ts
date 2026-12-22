import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/featureFlag/mocks.jest';
import '@web-api/persistence/postgres/trialSessions/mocks.jest';
import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import {
  ALLOWLIST_FEATURE_FLAGS,
  PROCEDURE_TYPES_MAP,
  SESSION_TERMS_DICT,
  SESSION_TYPES,
  TRIAL_SESSION_PROCEEDING_TYPES,
} from '@shared/business/entities/EntityConstants';
import { UnauthorizedError } from '@web-api/errors/errors';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { getTrialSessionPlanningReportDataInteractor } from '@web-api/business/useCases/trialSessions/getTrialSessionPlanningReportDataInteractor';
import {
  mockPetitionerUser,
  mockPetitionsClerkUser,
} from '@shared/test/mockAuthUsers';
import { getBlockedCasesCount as getBlockedCasesCountMock } from '@web-api/persistence/postgres/cases/reports/getBlockedCasesCount';
import { getEligibleCasesCount as getEligibleCasesCountMock } from '@web-api/persistence/postgres/cases/getEligibleCasesCount';
import { getTrialSessionById as getTrialSessionByIdMock } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';
import { getTrialSessions as getTrialSessionsMock } from '@web-api/persistence/postgres/trialSessions/getTrialSessions';
import { getFeatureFlagValues as getFeatureFlagValuesMock } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValues';

describe('getTrialSessionPlanningReportDataInteractor', () => {
  const getFeatureFlagValues = jest.mocked(getFeatureFlagValuesMock);

  const ALL_TRIAL_SESSIONS_MOCK: RawTrialSession[] = [
    {
      isCalendared: true,
      judge: {
        name: 'TEST_JUDGE_4',
        userId: 'TEST_JUDGE_ID',
      },
      sessionType: 'Hybrid',
      startDate: '2099-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2023',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: true,
      judge: {
        name: 'TEST_JUDGE_3',
        userId: 'TEST_JUDGE_ID',
      },
      sessionType: SESSION_TYPES.hybridSmall,
      startDate: '2098-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2023',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: true,
      judge: {
        name: 'TEST_JUDGE_2',
        userId: 'TEST_JUDGE_ID',
      },
      sessionType: 'Hybrid',
      startDate: '2099-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.SPRING,
      termYear: '2023',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: true,
      judge: {
        name: 'TEST_JUDGE_1',
        userId: 'TEST_JUDGE_ID',
      },
      sessionType: 'Hybrid',
      startDate: '2099-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.FALL,
      termYear: '2023',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: true,
      sessionType: 'Special',
      startDate: '2024-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: true,
      sessionType: 'Hybrid',
      startDate: '2024-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: false,
      sessionType: 'Special',
      startDate: '2024-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: true,
      sessionType: 'Special',
      startDate: '1998-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
      trialLocation: 'Fresno, California',
    } as RawTrialSession,
    {
      isCalendared: true,
      sessionType: 'Special',
      startDate: '1999-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
      trialLocation: 'Fresno, California',
    } as RawTrialSession,
    {
      isCalendared: true,
      sessionType: 'Special',
      startDate: '1997-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
    } as RawTrialSession,
    {
      isCalendared: true,
      sessionType: 'Special',
      startDate: '2024-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
    {
      isCalendared: true,
      sessionType: 'Hybrid',
      startDate: '2019-03-01T00:00:00.000Z',
      term: SESSION_TERMS_DICT.WINTER,
      termYear: '2024',
      trialLocation: 'Denver, Colorado',
    } as RawTrialSession,
  ];

  const getBlockedCasesCount = jest.mocked(getBlockedCasesCountMock);
  const getEligibleCasesCount = jest.mocked(getEligibleCasesCountMock);
  const getTrialSessionById = jest.mocked(getTrialSessionByIdMock);
  const getTrialSessions = jest.mocked(getTrialSessionsMock);
  const BLOCKED_CASES_COUNT_MOCK = 3;
  const REGULAR_ELIGIBLE_CASES_COUNT = 2;
  const SMALL_ELIGIBLE_CASES_COUNT = 1;

  beforeEach(() => {
    getTrialSessions.mockResolvedValue(ALL_TRIAL_SESSIONS_MOCK);

    getEligibleCasesCount.mockImplementation(({ procedureType }) => {
      if (procedureType === PROCEDURE_TYPES_MAP.regular) {
        return Promise.resolve(REGULAR_ELIGIBLE_CASES_COUNT);
      } else {
        return Promise.resolve(SMALL_ELIGIBLE_CASES_COUNT);
      }
    });

    getBlockedCasesCount.mockResolvedValue(BLOCKED_CASES_COUNT_MOCK);

    getFeatureFlagValues.mockResolvedValue([]);
  });

  it('should throw error if the user is "Unauthorized"', async () => {
    getTrialSessionById.mockResolvedValue(undefined);

    await expect(
      getTrialSessionPlanningReportDataInteractor(
        applicationContext,
        {
          term: 'WINTER',
          year: '2024',
        },
        mockPetitionerUser,
      ),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('should return the correct Trial Session Planning Data for the correct term', async () => {
    const { previousTerms, trialLocationData } =
      await getTrialSessionPlanningReportDataInteractor(
        applicationContext,
        {
          term: 'winter',
          year: '2024',
        },
        mockPetitionsClerkUser,
      );

    const DENVER_TRIAL_SESSION = trialLocationData.find(
      ts => ts.trialCityState === 'Denver, Colorado',
    );

    expect(DENVER_TRIAL_SESSION).toEqual({
      allCaseCount: 3,
      blockedCaseCount: 3,
      lastVisitedDate: '2099-03-01T00:00:00.000Z',
      previousTermsData: [
        ['(H) TEST_JUDGE_1'],
        ['(H) TEST_JUDGE_2'],
        ['(HS) TEST_JUDGE_3', '(H) TEST_JUDGE_4'],
      ],
      regularCaseCount: 2,
      smallCaseCount: 1,
      specialCaseCount: 2,
      stateAbbreviation: 'CO',
      trialCityState: 'Denver, Colorado',
    });

    expect(previousTerms).toEqual([
      { term: 'fall', termDisplay: 'Fall 2023', year: '2023' },
      { term: 'spring', termDisplay: 'Spring 2023', year: '2023' },
      { term: 'winter', termDisplay: 'Winter 2023', year: '2023' },
    ]);
  });

  it('should return the correct last visited date when there is no scheduled trial session in past 3 terms', async () => {
    const { trialLocationData } =
      await getTrialSessionPlanningReportDataInteractor(
        applicationContext,
        {
          term: 'winter',
          year: '2024',
        },
        mockPetitionsClerkUser,
      );

    const FRESNO_TRIAL_SESSION = trialLocationData.find(
      ts => ts.trialCityState === 'Fresno, California',
    );

    expect(FRESNO_TRIAL_SESSION).toMatchObject({
      lastVisitedDate: '1999-03-01T00:00:00.000Z',
      specialCaseCount: 2,
      trialCityState: 'Fresno, California',
    });
  });

  describe('Reporting sessions', () => {
    const buildCalendaredSession = (
      overrides: Partial<RawTrialSession>,
    ): RawTrialSession =>
      ({
        isCalendared: true,
        judge: { name: 'Judge Fried', userId: 'TEST_JUDGE_ID' },
        sessionType: SESSION_TYPES.small,
        startDate: '2023-10-02T04:00:00.000Z',
        term: SESSION_TERMS_DICT.FALL,
        termYear: '2023',
        trialLocation: 'Mobile, Alabama',
        ...overrides,
      }) as RawTrialSession;

    const getMobilePreviousTermsData = async (): Promise<string[][]> => {
      const { trialLocationData } =
        await getTrialSessionPlanningReportDataInteractor(
          applicationContext,
          { term: 'winter', year: '2024' },
          mockPetitionsClerkUser,
        );

      const mobile = trialLocationData.find(
        location => location.trialCityState === 'Mobile, Alabama',
      );
      if (!mobile) {
        throw new Error('The report has no row for Mobile, Alabama.');
      }

      return mobile.previousTermsData;
    };

    it('should count a calendared Reporting session as a scheduled session for the city and mark it with the "(RP)" suffix', async () => {
      getTrialSessions.mockResolvedValue([
        buildCalendaredSession({
          proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
        }),
      ]);

      const previousTermsData = await getMobilePreviousTermsData();

      expect(previousTermsData).toEqual([['(S) Fried (RP)'], [], []]);
    });

    it('should add the "(RP)" suffix to a Reporting session, but not to the other sessions in the same city and term', async () => {
      getTrialSessions.mockResolvedValue([
        buildCalendaredSession({
          judge: { name: 'Judge Toro', userId: 'TEST_JUDGE_ID_2' },
          proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
          sessionType: SESSION_TYPES.regular,
          startDate: '2023-10-09T04:00:00.000Z',
        }),
        buildCalendaredSession({
          proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
        }),
        buildCalendaredSession({
          judge: { name: 'Judge Buch', userId: 'TEST_JUDGE_ID_3' },
          proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.remote,
          sessionType: SESSION_TYPES.hybridSmall,
          startDate: '2023-10-16T04:00:00.000Z',
        }),
      ]);

      const previousTermsData = await getMobilePreviousTermsData();

      expect(previousTermsData).toEqual([
        ['(S) Fried', '(R) Toro (RP)', '(HS) Buch'],
        [],
        [],
      ]);
    });

    it('should NOT include a Reporting session that has not been calendared', async () => {
      getTrialSessions.mockResolvedValue([
        buildCalendaredSession({
          isCalendared: false,
          proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
        }),
      ]);

      const previousTermsData = await getMobilePreviousTermsData();

      expect(previousTermsData).toEqual([[], [], []]);
    });
  });

  describe('new-trial-cities feature flag', () => {
    const NEW_TRIAL_CITIES_FLAG_KEY =
      ALLOWLIST_FEATURE_FLAGS.NEW_TRIAL_CITIES.key;

    it('should NOT include new trial cities in trialLocationData when flag is disabled', async () => {
      const { trialLocationData } =
        await getTrialSessionPlanningReportDataInteractor(
          applicationContext,
          { term: 'winter', year: '2024' },
          mockPetitionsClerkUser,
        );

      const cityNames = trialLocationData.map(ts => ts.trialCityState);
      expect(cityNames).not.toContain('Austin, Texas');
      expect(cityNames).not.toContain('Charlotte, North Carolina');
      expect(cityNames).not.toContain('Newark, New Jersey');
      expect(cityNames).not.toContain('Orlando, Florida');
      expect(cityNames).not.toContain('Sacramento, California');
    });

    it('should include new trial cities in trialLocationData when flag is enabled', async () => {
      getFeatureFlagValues.mockResolvedValue([
        { name: NEW_TRIAL_CITIES_FLAG_KEY, value: { current: true } },
      ]);

      const { trialLocationData } =
        await getTrialSessionPlanningReportDataInteractor(
          applicationContext,
          { term: 'winter', year: '2024' },
          mockPetitionsClerkUser,
        );

      const cityNames = trialLocationData.map(ts => ts.trialCityState);
      expect(cityNames).toContain('Austin, Texas');
      expect(cityNames).toContain('Charlotte, North Carolina');
      expect(cityNames).toContain('Newark, New Jersey');
      expect(cityNames).toContain('Orlando, Florida');
      expect(cityNames).toContain('Sacramento, California');
    });
  });
});
