jest.mock('@web-api/persistence/postgres/database');

import { getDbReader as getDbReaderMock } from '@web-api/persistence/postgres/database';
import { getDocketEntriesByDocumentIds } from './getDocketEntriesByDocumentIds';

const getDbReader = jest.mocked(getDbReaderMock);

describe('getDocketEntriesByDocumentIds', () => {
  it('should return an empty array without querying when no ids are supplied', async () => {
    const result = await getDocketEntriesByDocumentIds({ documentIds: [] });

    expect(result).toEqual([]);
    expect(getDbReader).not.toHaveBeenCalled();
  });

  it('should match the supplied ids against all four id columns', async () => {
    const rows = [
      {
        docketEntryId: 'a',
        docketNumber: '101-20',
        documentContentsId: null,
        documentIdBeforeSignature: null,
        documentStorageId: 'b',
      },
    ];
    const comparisons: unknown[][] = [];
    const eb = Object.assign(
      jest.fn((...args: unknown[]) => {
        comparisons.push(args);
        return args;
      }),
      { or: jest.fn((exprs: unknown[]) => exprs) },
    );
    const reader = {
      execute: jest.fn().mockResolvedValue(rows),
      select: jest.fn(),
      selectFrom: jest.fn(),
      where: jest.fn((cb: (e: typeof eb) => unknown) => {
        cb(eb);
        return reader;
      }),
    };
    reader.select.mockReturnValue(reader);
    reader.selectFrom.mockReturnValue(reader);
    getDbReader.mockImplementation(async cb => await cb(reader as never));

    const result = await getDocketEntriesByDocumentIds({
      documentIds: ['a', 'b'],
    });

    expect(result).toEqual(rows);
    expect(reader.selectFrom).toHaveBeenCalledWith('dwDocketEntry');
    expect(eb.or).toHaveBeenCalledTimes(1);
    expect(comparisons).toEqual([
      ['docketEntryId', 'in', ['a', 'b']],
      ['documentStorageId', 'in', ['a', 'b']],
      ['documentContentsId', 'in', ['a', 'b']],
      ['documentIdBeforeSignature', 'in', ['a', 'b']],
    ]);
  });
});
