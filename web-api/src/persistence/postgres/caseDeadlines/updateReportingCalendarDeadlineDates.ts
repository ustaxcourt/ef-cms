import { REPORTING_CALENDAR_DEADLINE_DESCRIPTION } from '@shared/business/entities/EntityConstants';
import { calculateDate } from '@shared/business/utilities/DateHandler';
import { pgUpdateTable } from '@web-api/persistence/postgres/utils/operation/pgUpdateTable';

/**
 * Moves the deadlines that a Reporting calendar created to the new due date.
 * Only deadlines that this trial session created are changed, so deadlines that
 * users added are left alone. A user's edits to a created deadline are overwritten,
 * so it always has the Reporting calendar description and the session due date.
 */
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
