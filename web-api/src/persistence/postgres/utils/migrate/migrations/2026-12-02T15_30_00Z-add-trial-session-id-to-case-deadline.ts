import { Kysely } from 'kysely';

const TABLE_NAME = 'dwCaseDeadline';
const COLUMN_NAME = 'trialSessionId';
const CASE_DEADLINE_TRIAL_SESSION_ID_INDEX =
  'idx_case_deadline_trial_session_id';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable(TABLE_NAME)
    .addColumn(COLUMN_NAME, 'varchar')
    .execute();

  await db.schema
    .createIndex(CASE_DEADLINE_TRIAL_SESSION_ID_INDEX)
    .on(TABLE_NAME)
    .column(COLUMN_NAME)
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex(CASE_DEADLINE_TRIAL_SESSION_ID_INDEX).execute();
  await db.schema.alterTable(TABLE_NAME).dropColumn(COLUMN_NAME).execute();
}
