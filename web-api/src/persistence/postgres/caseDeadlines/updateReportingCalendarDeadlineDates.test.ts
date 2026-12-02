jest.mock('@web-api/persistence/postgres/utils/operation/pgUpdateTable');
import { REPORTING_CALENDAR_DEADLINE_DESCRIPTION } from '@shared/business/entities/EntityConstants';
import { calculateDate } from '@shared/business/utilities/DateHandler';
import { pgUpdateTable as pgUpdateTableMock } from '@web-api/persistence/postgres/utils/operation/pgUpdateTable';
import { updateReportingCalendarDeadlineDates } from '@web-api/persistence/postgres/caseDeadlines/updateReportingCalendarDeadlineDates';

describe('updateReportingCalendarDeadlineDates', () => {
  const pgUpdateTable = jest.mocked(pgUpdateTableMock);
  const newDueDate = '2027-03-25T04:00:00.000Z';
  const trialSessionId = '6805d1ab-18d0-43ec-bafb-654e83405416';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should move the deadlines this Reporting calendar created for the given cases, and reset their description', async () => {
    await updateReportingCalendarDeadlineDates({
      docketNumbers: ['101-26', '102-26'],
      newDueDate,
      trialSessionId,
    });

    const { table, values, where } = pgUpdateTable.mock.calls[0][0];
    expect(table).toBe('dwCaseDeadline');
    expect(values).toEqual({
      deadlineDate: calculateDate({ dateString: newDueDate }),
      description: REPORTING_CALENDAR_DEADLINE_DESCRIPTION,
    });

    const conditions: unknown[][] = [];
    const builder = {
      where: (...args: unknown[]) => {
        conditions.push(args);
        return builder;
      },
    };
    where(builder as never);
    expect(conditions).toEqual([
      ['trialSessionId', '=', trialSessionId],
      ['docketNumber', 'in', ['101-26', '102-26']],
    ]);
  });

  it('should not update anything when there are no cases', async () => {
    await updateReportingCalendarDeadlineDates({
      docketNumbers: [],
      newDueDate,
      trialSessionId,
    });

    expect(pgUpdateTable).not.toHaveBeenCalled();
  });
});
