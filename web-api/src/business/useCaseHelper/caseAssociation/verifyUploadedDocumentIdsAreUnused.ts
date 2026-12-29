import { InvalidRequest } from '@web-api/errors/errors';
import { getDocketEntriesByDocumentIds } from '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocumentIds';

export const verifyUploadedDocumentIdsAreUnused = async ({
  documentIds,
}: {
  documentIds: (string | null | undefined)[];
}): Promise<void> => {
  const idsToCheck = [
    ...new Set(
      documentIds.filter((id): id is string => typeof id === 'string' && !!id),
    ),
  ];

  if (!idsToCheck.length) {
    return;
  }

  const matches = await getDocketEntriesByDocumentIds({
    documentIds: idsToCheck,
  });
  if (matches.length) {
    throw new InvalidRequest(
      'One or more supplied document ids are already in use',
    );
  }
};
