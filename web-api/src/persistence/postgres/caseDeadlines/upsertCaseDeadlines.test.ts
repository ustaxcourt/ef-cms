import { CaseDeadline } from '@shared/business/entities/CaseDeadline';
import { upsertCaseDeadlines } from '@web-api/persistence/postgres/caseDeadlines/upsertCaseDeadlines';

jest.mock('@web-api/persistence/postgres/utils/operation/pgInsertInto', () => ({
  pgInsertInto: jest.fn(),
}));

const { pgInsertInto } = jest.requireMock(
  '@web-api/persistence/postgres/utils/operation/pgInsertInto',
);

describe('upsertCaseDeadlines', () => {
  const caseDeadline = new CaseDeadline({
    associatedJudge: 'Judge Buch',
    associatedJudgeId: 'dabbad02-18d0-43ec-bafb-654e83405416',
    deadlineDate: '2027-03-21T04:00:00.000Z',
    description: 'PTMs Due',
    docketNumber: '101-26',
    trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
  })
    .validate()
    .toRawObject();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should keep the trial session that created a deadline when the deadline is updated', async () => {
    pgInsertInto.mockResolvedValue([]);

    await upsertCaseDeadlines([caseDeadline]);

    expect(pgInsertInto).toHaveBeenCalledWith({
      table: 'dwCaseDeadline',
      values: [
        expect.objectContaining({
          caseDeadlineId: caseDeadline.caseDeadlineId,
          trialSessionId: '6805d1ab-18d0-43ec-bafb-654e83405416',
        }),
      ],
      onConflictColumns: ['caseDeadlineId'],
      excludeFromUpdateColumns: ['trialSessionId'],
    });
  });

  it('should not write anything when there are no deadlines', async () => {
    const result = await upsertCaseDeadlines([]);

    expect(result).toEqual([]);
    expect(pgInsertInto).not.toHaveBeenCalled();
  });
});
