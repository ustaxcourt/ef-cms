import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';

jest.mock(
  '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocketNumberAndDocketEntryId',
);
jest.mock(
  '@web-api/persistence/postgres/workitems/getWorkItemByDocketNumberAndDocketEntryId',
);
import { MOCK_CASE } from '@shared/test/mockCase';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { getDocketEntriesByDocketNumberAndDocketEntryId as getDocketEntriesByDocketNumberAndDocketEntryIdMock } from '@web-api/persistence/postgres/docketEntries/getDocketEntriesByDocketNumberAndDocketEntryId';
import { getWorkItemByDocketNumberAndDocketEntryId as getWorkItemByDocketNumberAndDocketEntryIdMock } from '@web-api/persistence/postgres/workitems/getWorkItemByDocketNumberAndDocketEntryId';
import {
  mockAdmissionsClerkUser,
  mockDocketClerkUser,
} from '@shared/test/mockAuthUsers';
import { unsealDocketEntryInteractor } from './unsealDocketEntryInteractor';

describe('unsealDocketEntryInteractor', () => {
  const answerDocketEntryId = 'e6b81f4d-1e47-423a-8caf-6d2fdc3d3859';
  const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
  const getDocketEntriesByDocketNumberAndDocketEntryId =
    getDocketEntriesByDocketNumberAndDocketEntryIdMock as jest.Mock;
  const getWorkItemByDocketNumberAndDocketEntryId =
    getWorkItemByDocketNumberAndDocketEntryIdMock as jest.Mock;

  it('should only allow docket and petitions clerks to unseal a docket entry', async () => {
    await expect(
      unsealDocketEntryInteractor(
        {
          docketEntryId: '8675309b-18d0-43ec-bafb-654e83405411',
          docketNumber: '101-20',
        },
        mockAdmissionsClerkUser,
      ),
    ).rejects.toThrow('Unauthorized');
  });

  it('should throw an error when the docket entry is not found', async () => {
    getCaseByDocketNumber.mockReturnValue({});
    getDocketEntriesByDocketNumberAndDocketEntryId.mockResolvedValue([]);
    getWorkItemByDocketNumberAndDocketEntryId.mockResolvedValue(undefined);

    await expect(
      unsealDocketEntryInteractor(
        {
          docketEntryId: '8675309b-18d0-43ec-bafb-654e83405411',
          docketNumber: '101-20',
        },
        mockDocketClerkUser,
      ),
    ).rejects.toThrow('Docket entry not found');
  });

  it('should mark the docket entry as unsealed and save', async () => {
    getCaseByDocketNumber.mockReturnValue(MOCK_CASE);
    getDocketEntriesByDocketNumberAndDocketEntryId.mockResolvedValue([
      MOCK_CASE.docketEntries[0],
    ]);
    getWorkItemByDocketNumberAndDocketEntryId.mockResolvedValue(undefined);

    const unsealedDocketEntry = await unsealDocketEntryInteractor(
      {
        docketEntryId: answerDocketEntryId,
        docketNumber: MOCK_CASE.docketNumber,
      },
      mockDocketClerkUser,
    );
    expect(unsealedDocketEntry).toBeDefined();
    expect(unsealedDocketEntry.isSealed).toEqual(false);
    expect(unsealedDocketEntry.sealedTo).toEqual(undefined);
  });
});
