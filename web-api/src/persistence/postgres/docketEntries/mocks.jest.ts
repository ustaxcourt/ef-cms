import { mockFactory } from '@shared/test/mockFactory';

jest.mock(
  '@web-api/persistence/postgres/docketEntries/upsertDocketEntries',
  () => mockFactory('upsertDocketEntries'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/reports/getAllPendingMotionDocketEntriesForJudge',
  () => mockFactory('getAllPendingMotionDocketEntriesForJudge'),
);

jest.mock('@web-api/persistence/postgres/docketEntries/deleteDocketEntry', () =>
  mockFactory('deleteDocketEntry'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/updateDocketEntryPendingServiceStatus.ts',
  () => mockFactory('updateDocketEntryPendingServiceStatus'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocketNumberAndDocketEntryId',
  () => mockFactory('getDocketEntriesByDocketNumberAndDocketEntryId'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/getDocketEntriesById',
  () => mockFactory('getDocketEntriesById'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/upsertDocketEntryRelatedEntries',
  () => mockFactory('upsertDocketEntryRelatedEntries'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/updateDocketEntryRelatedEntryServed',
  () => mockFactory('updateDocketEntryRelatedEntryServed'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/updateDocketEntryProcessingStatus',
  () => mockFactory('updateDocketEntryProcessingStatus'),
);

jest.mock(
  '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocumentIds',
  () => mockFactory('getDocketEntriesByDocumentIds', []),
);
