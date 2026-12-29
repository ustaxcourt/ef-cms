import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import { InvalidRequest } from '@web-api/errors/errors';
import { getDocketEntriesByDocumentIds } from '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocumentIds';
import { verifyUploadedDocumentIdsAreUnused } from './verifyUploadedDocumentIdsAreUnused';

const mockGetDocketEntriesByDocumentIds = jest.mocked(
  getDocketEntriesByDocumentIds,
);

describe('verifyUploadedDocumentIdsAreUnused', () => {
  beforeEach(() => {
    mockGetDocketEntriesByDocumentIds.mockResolvedValue([]);
  });

  it('should not query when no usable ids are supplied', async () => {
    await verifyUploadedDocumentIdsAreUnused({
      documentIds: [undefined, null, ''],
    });

    expect(mockGetDocketEntriesByDocumentIds).not.toHaveBeenCalled();
  });

  it('should query once with de-duplicated, non-empty ids', async () => {
    await verifyUploadedDocumentIdsAreUnused({
      documentIds: ['a', undefined, 'b', 'a', null],
    });

    expect(mockGetDocketEntriesByDocumentIds).toHaveBeenCalledTimes(1);
    expect(mockGetDocketEntriesByDocumentIds).toHaveBeenCalledWith({
      documentIds: ['a', 'b'],
    });
  });

  it('should resolve when none of the ids are in use', async () => {
    await expect(
      verifyUploadedDocumentIdsAreUnused({ documentIds: ['a'] }),
    ).resolves.toBeUndefined();
  });

  it('should throw InvalidRequest when any id is already attached to a docket entry', async () => {
    mockGetDocketEntriesByDocumentIds.mockResolvedValue([
      {
        docketEntryId: 'existing',
        docketNumber: '101-20',
        documentContentsId: null,
        documentIdBeforeSignature: null,
        documentStorageId: 'a',
      },
    ]);

    const promise = verifyUploadedDocumentIdsAreUnused({
      documentIds: ['a'],
    });

    await expect(promise).rejects.toThrow(InvalidRequest);
    await expect(promise).rejects.toThrow(
      'One or more supplied document ids are already in use',
    );
  });
});
