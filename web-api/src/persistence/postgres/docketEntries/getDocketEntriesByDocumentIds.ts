import { getDbReader } from '@web-api/persistence/postgres/database';

export type DocketEntryDocumentIdMatch = {
  docketEntryId: string;
  docketNumber: string;
  documentContentsId: string | null;
  documentIdBeforeSignature: string | null;
  documentStorageId: string;
};

export const getDocketEntriesByDocumentIds = async ({
  documentIds,
}: {
  documentIds: string[];
}): Promise<DocketEntryDocumentIdMatch[]> => {
  if (!documentIds.length) {
    return [];
  }

  return await getDbReader(reader =>
    reader
      .selectFrom('dwDocketEntry')
      .select([
        'docketEntryId',
        'docketNumber',
        'documentStorageId',
        'documentContentsId',
        'documentIdBeforeSignature',
      ])
      .where(eb =>
        eb.or([
          eb('docketEntryId', 'in', documentIds),
          eb('documentStorageId', 'in', documentIds),
          eb('documentContentsId', 'in', documentIds),
          eb('documentIdBeforeSignature', 'in', documentIds),
        ]),
      )
      .execute(),
  );
};
