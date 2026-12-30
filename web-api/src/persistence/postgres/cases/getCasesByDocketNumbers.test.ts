jest.mock('@web-api/persistence/postgres/database');
jest.mock('@web-api/persistence/postgres/caseCorrespondences/mapper');
jest.mock('@web-api/persistence/postgres/docketEntries/mapper');
jest.mock('@web-api/persistence/postgres/trialSessions/mapper');
jest.mock('@web-api/persistence/postgres/users/mapper');
jest.mock('@web-api/persistence/postgres/docketEntries/commonQueries', () => ({
  DOCKET_ENTRY_COLUMNS_WITHOUT_SERVED_PARTIES: ['docketEntryId'],
  docketEntriesBaseQuery: jest.fn(),
}));

import { MOCK_CASE } from '@shared/test/mockCase';
import { ROLES } from '@shared/business/entities/EntityConstants';
import { getDbReader as getDbReaderMock } from '@web-api/persistence/postgres/database';
import { Kysely } from 'kysely';
import { Database } from '@web-api/persistence/postgres/database-schema';
import { toKyselyNewCase } from '@web-api/persistence/postgres/cases/mapper';
import { docketEntriesBaseQuery } from '@web-api/persistence/postgres/docketEntries/commonQueries';
import {
  ALL_OMITTABLE_CASE_FIELDS,
  formatNotFoundCasesMessage,
  getCasesByDocketNumbers,
  getDocketEntriesOnCases,
} from './getCasesByDocketNumbers';

const getDbReader = jest.mocked(getDbReaderMock);
const mockDocketEntriesBaseQuery = jest.mocked(docketEntriesBaseQuery);

type MockQueryResults = {
  caseMetadata: unknown[];
  privatePractitioners: unknown[];
  irsPractitioners: unknown[];
  docketEntries: unknown[];
  correspondences: unknown[];
  hearings: unknown[];
};

const createMockQueryReader = (results: MockQueryResults): Kysely<Database> => {
  let selectedTable = '';
  let conditions: unknown[][] = [];
  const reader = {
    selectFrom: jest.fn(),
    innerJoin: jest.fn(),
    where: jest.fn(),
    selectAll: jest.fn(),
    select: jest.fn(),
    orderBy: jest.fn(),
    execute: jest.fn(),
  };

  reader.selectFrom.mockImplementation((table: string) => {
    selectedTable = table;
    conditions = [];
    return reader;
  });
  reader.innerJoin.mockImplementation(() => reader);
  reader.where.mockImplementation((...condition: unknown[]) => {
    conditions.push(condition);
    return reader;
  });
  reader.selectAll.mockImplementation(() => reader);
  reader.select.mockImplementation(() => reader);
  reader.orderBy.mockImplementation(() => reader);
  reader.execute.mockImplementation(() => {
    if (selectedTable === 'dwCase') {
      return Promise.resolve(results.caseMetadata);
    }

    if (selectedTable === 'dwUserOnCase as uoc') {
      const actingAsRole = conditions.find(
        condition => condition[0] === 'uoc.actingAsRole',
      )?.[2];

      return Promise.resolve(
        actingAsRole === ROLES.privatePractitioner
          ? results.privatePractitioners
          : results.irsPractitioners,
      );
    }

    if (selectedTable === 'dwCaseCorrespondence as cc') {
      return Promise.resolve(results.correspondences);
    }

    if (selectedTable === 'dwTrialSessionCase as ch') {
      return Promise.resolve(results.hearings);
    }

    return Promise.resolve([]);
  });

  return reader as unknown as Kysely<Database>;
};

const createCaseMetadata = (docketNumber: string) => ({
  ...toKyselyNewCase({ ...MOCK_CASE, docketNumber }),
  petitioners: MOCK_CASE.petitioners,
});

const mockDatabaseQueries = (results: MockQueryResults): void => {
  getDbReader.mockImplementation(
    async callback => await callback(createMockQueryReader(results)),
  );
  mockDocketEntriesBaseQuery.mockImplementation(() =>
    Promise.resolve({
      execute: () => Promise.resolve(results.docketEntries),
    } as never),
  );
};

const emptyQueryResults = (): MockQueryResults => ({
  caseMetadata: [],
  privatePractitioners: [],
  irsPractitioners: [],
  docketEntries: [],
  correspondences: [],
  hearings: [],
});

describe('formatNotFoundCasesMessage', () => {
  it('uses singular wording when one case was not found', () => {
    expect(formatNotFoundCasesMessage(['999-99'])).toEqual(
      'Case 999-99 was not found.',
    );
  });

  it('uses plural wording when multiple cases were not found', () => {
    expect(formatNotFoundCasesMessage(['999-99', '123-45'])).toEqual(
      'Cases 999-99, 123-45 not found',
    );
  });
});

describe('getCasesByDocketNumbers', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockDatabaseQueries(emptyQueryResults());
  });

  it('returns an empty list without querying the database when no docket numbers are supplied', async () => {
    await expect(
      getCasesByDocketNumbers({ docketNumbers: [] }),
    ).resolves.toEqual([]);

    expect(getDbReader).not.toHaveBeenCalled();
  });

  it('returns requested cases in docket-number order with associated case data', async () => {
    mockDatabaseQueries({
      caseMetadata: [
        createCaseMetadata('101-18'),
        createCaseMetadata('102-18'),
      ],
      privatePractitioners: [{ docketNumber: '101-18', userId: 'private-1' }],
      irsPractitioners: [{ docketNumber: '101-18', userId: 'irs-1' }],
      docketEntries: [
        {
          docketNumber: '101-18',
          docketEntryId: 'archived-entry',
          archived: true,
          createdAt: '2020-01-02T00:00:00.000Z',
        },
        {
          docketNumber: '101-18',
          docketEntryId: 'active-entry',
          archived: false,
          createdAt: '2020-01-01T00:00:00.000Z',
        },
      ],
      correspondences: [
        { docketNumber: '101-18', archived: true },
        { docketNumber: '101-18', archived: false },
      ],
      hearings: [
        {
          docketNumber: '101-18',
          trialSessionId: 'session-1',
          pdf: [],
          caseOrders: [],
        },
        {
          docketNumber: '101-18',
          trialSessionId: 'session-2',
          pdf: [],
          caseOrders: [],
        },
      ],
    });

    const cases = await getCasesByDocketNumbers({
      docketNumbers: ['102-18', '101-18'],
    });

    expect(cases.map(c => c.docketNumber)).toEqual(['102-18', '101-18']);
    expect(cases[1].docketEntries).toHaveLength(1);
    expect(cases[1].archivedDocketEntries).toHaveLength(1);
    expect(cases[1].correspondence).toHaveLength(1);
    expect(cases[1].archivedCorrespondences).toHaveLength(1);
    expect(cases[1].hearings).toHaveLength(2);
  });

  it('skips optional data queries when all omittable fields are excluded', async () => {
    mockDatabaseQueries({
      ...emptyQueryResults(),
      caseMetadata: [createCaseMetadata('101-18')],
      privatePractitioners: [{ docketNumber: '101-18', userId: 'private-1' }],
      irsPractitioners: [{ docketNumber: '101-18', userId: 'irs-1' }],
      docketEntries: [{ docketNumber: '101-18', docketEntryId: 'entry-1' }],
      correspondences: [{ docketNumber: '101-18' }],
      hearings: [{ docketNumber: '101-18' }],
    });

    const cases = await getCasesByDocketNumbers({
      docketNumbers: ['101-18'],
      excludeFields: [...ALL_OMITTABLE_CASE_FIELDS],
    });

    expect(cases).toHaveLength(1);
    expect(mockDocketEntriesBaseQuery).not.toHaveBeenCalled();
    expect(getDbReader).toHaveBeenCalledTimes(1);
  });

  it('throws a singular not-found error when one requested case is missing', async () => {
    await expect(
      getCasesByDocketNumbers({
        docketNumbers: ['999-99'],
        excludeFields: [...ALL_OMITTABLE_CASE_FIELDS],
      }),
    ).rejects.toThrow('Case 999-99 was not found.');
  });

  it('throws a plural not-found error when multiple requested cases are missing', async () => {
    await expect(
      getCasesByDocketNumbers({
        docketNumbers: ['999-99', '123-45'],
        excludeFields: [...ALL_OMITTABLE_CASE_FIELDS],
      }),
    ).rejects.toThrow('Cases 999-99, 123-45 not found');
  });
});

describe('getDocketEntriesOnCases', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockDatabaseQueries({
      ...emptyQueryResults(),
      docketEntries: [{ docketNumber: '101-18', docketEntryId: 'entry-1' }],
    });
  });

  it('returns docket entries for the requested cases', async () => {
    await expect(getDocketEntriesOnCases(['101-18'])).resolves.toEqual([
      { docketNumber: '101-18', docketEntryId: 'entry-1' },
    ]);

    expect(mockDocketEntriesBaseQuery).toHaveBeenCalledWith({
      docketNumbers: ['101-18'],
    });
  });
});
