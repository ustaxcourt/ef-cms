import { REPORTING_CALENDAR_DEADLINE_DESCRIPTION } from '@shared/business/entities/EntityConstants';
import { calculateDate } from '@shared/business/utilities/DateHandler';
import { pgUpdateTable } from '@web-api/persistence/postgres/utils/operation/pgUpdateTable';

// Matches by trialSessionId so deadlines that users added do not move. User edits
// to a created deadline are overwritten with the session due date and description.
export const updateReportingCalendarDeadlineDates = async ({
  docketNumbers,
  newDueDate,
  trialSessionId,
}: {
  docketNumbers: string[];
  newDueDate: string;
  trialSessionId: string;
}): Promise<void> => {
  if (!docketNumbers.length) {
    return;
  }

  await pgUpdateTable({
    table: 'dwCaseDeadline',
    values: {
      deadlineDate: calculateDate({ dateString: newDueDate }),
      description: REPORTING_CALENDAR_DEADLINE_DESCRIPTION,
    },
    where: db =>
      db
        .where('trialSessionId', '=', trialSessionId)
        .where('docketNumber', 'in', docketNumbers),
  });
};
