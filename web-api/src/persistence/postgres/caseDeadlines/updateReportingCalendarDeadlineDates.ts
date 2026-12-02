import { REPORTING_CALENDAR_DEADLINE_DESCRIPTION } from '@shared/business/entities/EntityConstants';
import { calculateDate } from '@shared/business/utilities/DateHandler';
import { pgUpdateTable } from '@web-api/persistence/postgres/utils/operation/pgUpdateTable';

/**
 * Moves the deadlines that a Reporting calendar created to a new due date.
 * Only a deadline that this trial session created, with the Reporting calendar
 * description, that is still on the previous due date is changed. Deadlines that
 * users added or edited are left alone.
 */
export const updateReportingCalendarDeadlineDates = async ({
  docketNumbers,
  newDueDate,
  previousDueDate,
  trialSessionId,
}: {
  docketNumbers: string[];
  newDueDate: string;
  previousDueDate: string;
  trialSessionId: string;
}): Promise<void> => {
  if (!docketNumbers.length) {
    return;
  }

  await pgUpdateTable({
    table: 'dwCaseDeadline',
    values: { deadlineDate: calculateDate({ dateString: newDueDate }) },
    where: db =>
      db
        .where('trialSessionId', '=', trialSessionId)
        .where('docketNumber', 'in', docketNumbers)
        .where('description', '=', REPORTING_CALENDAR_DEADLINE_DESCRIPTION)
        .where(
          'deadlineDate',
          '=',
          calculateDate({ dateString: previousDueDate }),
        ),
  });
};
