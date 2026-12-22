import { RawCaseDeadline } from '@shared/business/entities/CaseDeadline';
import {
  fromCaseDeadlineKysely,
  toKyselyNewCaseDeadline,
} from '@web-api/persistence/postgres/caseDeadlines/mapper';
import { pgInsertInto } from '@web-api/persistence/postgres/utils/operation/pgInsertInto';

export const upsertCaseDeadlines = async (
  caseDeadlinesToUpsert: RawCaseDeadline[],
) => {
  if (!caseDeadlinesToUpsert.length) {
    return [];
  }

  const caseDeadlines = await pgInsertInto({
    table: 'dwCaseDeadline',
    values: caseDeadlinesToUpsert.map(cd => toKyselyNewCaseDeadline(cd)),
    onConflictColumns: ['caseDeadlineId'],
    // The trial session that created a deadline never changes, and the deadline form does not send it
    excludeFromUpdateColumns: ['trialSessionId'],
  });

  return caseDeadlines.map(cd => fromCaseDeadlineKysely(cd));
};
