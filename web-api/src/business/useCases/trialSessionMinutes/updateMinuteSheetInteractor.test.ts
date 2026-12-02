import '@web-api/persistence/postgres/trialSessions/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import { MOCK_TRIAL_REGULAR } from '@shared/test/mockTrial';
import { TRIAL_SESSION_PROCEEDING_TYPES } from '@shared/business/entities/EntityConstants';
import { UnauthorizedError } from '@web-api/errors/errors';
import { updateMinuteSheetInteractor } from './updateMinuteSheetInteractor';
import {
  mockDocketClerkUser,
  mockTrialClerkUser,
} from '@shared/test/mockAuthUsers';
import { mockMinuteSheet } from '@shared/test/mockMinuteSheet';
import { getTrialSessionById as getTrialSessionByIdMock } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';
import { upsertMinuteSheet } from '@web-api/persistence/postgres/minuteSheets/updateMinuteSheet';
import { withTransaction } from '@web-api/persistence/postgres/utils/transactions';

jest.mock(
  '@web-api/persistence/postgres/minuteSheets/updateMinuteSheet',
  () => ({
    upsertMinuteSheet: jest.fn(),
  }),
);
const getTrialSessionById = jest.mocked(getTrialSessionByIdMock);
const mockUpsertMinuteSheet = upsertMinuteSheet as jest.Mock;

describe('updateMinuteSheetInteractor', () => {
  const mockParams = {
    docketNumber: '123-45',
    trialSessionId: 'trial-123',
    minuteSheet: mockMinuteSheet,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    getTrialSessionById.mockResolvedValue(MOCK_TRIAL_REGULAR);
  });

  it('throws an unauthorized error when user lacks permission', async () => {
    await expect(
      updateMinuteSheetInteractor(mockParams, mockDocketClerkUser),
    ).rejects.toThrow(new UnauthorizedError('Unauthorized'));
  });

  it('throws a not found error when the trial session does not exist', async () => {
    getTrialSessionById.mockResolvedValue(undefined);

    await expect(
      updateMinuteSheetInteractor(mockParams, mockTrialClerkUser),
    ).rejects.toThrow('Trial session trial-123 was not found.');
    expect(upsertMinuteSheet).not.toHaveBeenCalled();
  });

  it('throws an invalid request error without writing when the trial session is a Reporting session', async () => {
    getTrialSessionById.mockResolvedValue({
      ...MOCK_TRIAL_REGULAR,
      proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
    });

    await expect(
      updateMinuteSheetInteractor(mockParams, mockTrialClerkUser),
    ).rejects.toThrow(
      'Minute sheets cannot be created for Reporting sessions.',
    );
    expect(upsertMinuteSheet).not.toHaveBeenCalled();
  });

  it('successfully updates minute sheet when user has permission', async () => {
    const mockUpdatedMinuteSheet = {
      content: mockParams.minuteSheet,
      docketNumber: '123-45',
      trialSessionId: 'trial-123',
    };

    mockUpsertMinuteSheet.mockResolvedValue(mockUpdatedMinuteSheet);

    const result = await updateMinuteSheetInteractor(
      mockParams,
      mockTrialClerkUser,
    );

    expect(result).toEqual(mockUpdatedMinuteSheet);
    expect(withTransaction).toHaveBeenCalledTimes(1);
    expect(upsertMinuteSheet).toHaveBeenCalledWith({
      minuteSheetToUpsert: {
        content: mockParams.minuteSheet,
        docketNumber: mockParams.docketNumber,
        trialSessionId: mockParams.trialSessionId,
      },
    });
  });
});
