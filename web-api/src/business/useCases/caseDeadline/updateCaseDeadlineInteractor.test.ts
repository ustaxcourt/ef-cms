import '@web-api/persistence/postgres/caseDeadlines/mocks.jest';
jest.mock(
  '@web-api/persistence/postgres/caseDeadlines/getCaseDeadlinesByConsolidatedCaseDeadlineIds',
);
import { CaseDeadline } from '@shared/business/entities/CaseDeadline';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { mockPetitionsClerkUser } from '@shared/test/mockAuthUsers';
import { updateCaseDeadlineInteractor } from './updateCaseDeadlineInteractor';
import { upsertCaseDeadlines as upsertCaseDeadlinesMock } from '@web-api/persistence/postgres/caseDeadlines/upsertCaseDeadlines';
import { getCaseDeadlinesByConsolidatedCaseDeadlineIds as getCaseDeadlinesByConsolidatedCaseDeadlineIdsMock } from '@web-api/persistence/postgres/caseDeadlines/getCaseDeadlinesByConsolidatedCaseDeadlineIds';

const upsertCaseDeadlines = upsertCaseDeadlinesMock as jest.Mock;
const getCaseDeadlinesByConsolidatedCaseDeadlineIds =
  getCaseDeadlinesByConsolidatedCaseDeadlineIdsMock as jest.Mock;

describe('updateCaseDeadlineInteractor', () => {
  const CASE_DEADLINE_ID = '6805d1ab-18d0-43ec-bafb-654e83405416';

  const mockCaseDeadline = new CaseDeadline({
    associatedJudge: 'Buch',
    associatedJudgeId: 'dabbad02-18d0-43ec-bafb-654e83405416',
    caseDeadlineId: CASE_DEADLINE_ID,
    deadlineDate: '2019-03-01T21:42:29.073Z',
    description: 'hello world',
    docketNumber: '123-20',
  });

  beforeEach(() => {
    getCaseDeadlinesByConsolidatedCaseDeadlineIds.mockReturnValue([]);
  });

  it('throws an error if the user is not valid or authorized', async () => {
    await expect(
      updateCaseDeadlineInteractor(
        {
          caseDeadline: mockCaseDeadline,
        },
        {} as UnknownAuthUser,
      ),
    ).rejects.toThrow('Unauthorized');
  });

  it('updates a case deadline', async () => {
    const caseDeadline = await updateCaseDeadlineInteractor(
      {
        caseDeadline: mockCaseDeadline,
      },
      mockPetitionsClerkUser,
    );

    expect(upsertCaseDeadlines.mock.calls[0][0]).toMatchObject([
      mockCaseDeadline,
    ]);
    expect(caseDeadline).toBeDefined();
  });

  it('does not save a trial session ID sent by the user, because only a Reporting calendar links a deadline to its trial session', async () => {
    await updateCaseDeadlineInteractor(
      {
        caseDeadline: new CaseDeadline({
          ...mockCaseDeadline,
          trialSessionId: '7a1b2c3d-18d0-43ec-bafb-654e83405416',
        }),
      },
      mockPetitionsClerkUser,
    );

    expect(
      upsertCaseDeadlines.mock.calls[0][0][0].trialSessionId,
    ).toBeUndefined();
  });

  describe('Consolidated Group', () => {
    it('should update all deadlines in a consolidated group', async () => {
      const LEAD_DOCKET_NUMBER = '101-25';
      const CHILD_DOCKET_NUMBER = '102-25';
      getCaseDeadlinesByConsolidatedCaseDeadlineIds.mockReturnValue([
        {
          ...mockCaseDeadline,
          description: 'TEST_OLD_DESCRIPTION',
          deadlineDate: '1111-03-01T21:42:29.073Z',
          docketNumber: CHILD_DOCKET_NUMBER,
        },
      ]);

      await updateCaseDeadlineInteractor(
        {
          caseDeadline: {
            ...mockCaseDeadline,
            description: 'TEST_UPDATED_DESCRIPTION',
            deadlineDate: '9999-03-01T21:42:29.073Z',
            docketNumber: LEAD_DOCKET_NUMBER,
          } as CaseDeadline,
        },
        mockPetitionsClerkUser,
      );

      const getCaseDeadlinesByConsolidatedCaseDeadlineIdCalls =
        getCaseDeadlinesByConsolidatedCaseDeadlineIds.mock.calls;

      expect(getCaseDeadlinesByConsolidatedCaseDeadlineIdCalls.length).toEqual(
        1,
      );
      expect(getCaseDeadlinesByConsolidatedCaseDeadlineIdCalls[0]).toEqual([
        [mockCaseDeadline.caseDeadlineId],
      ]);

      const upsertCaseDeadlinesCalls = upsertCaseDeadlines.mock.calls;
      expect(upsertCaseDeadlinesCalls[0][0].length).toEqual(2);
      expect(upsertCaseDeadlinesCalls[0][0]).toMatchObject([
        {
          docketNumber: LEAD_DOCKET_NUMBER,
          description: 'TEST_UPDATED_DESCRIPTION',
          deadlineDate: '9999-03-01T21:42:29.073Z',
        },
        {
          docketNumber: CHILD_DOCKET_NUMBER,
          description: 'TEST_UPDATED_DESCRIPTION',
          deadlineDate: '9999-03-01T21:42:29.073Z',
        },
      ]);
    });
  });
});
