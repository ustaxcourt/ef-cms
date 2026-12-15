import { getFeatureFlagValues } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValues';
import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { createApplicationContext as applicationContextFactory } from '../../web-api/src/applicationContext';
import {
  getFormattedDocumentQCMyOutbox,
  getFormattedDocumentQCSectionOutbox,
  loginAsOperation,
  setupTest,
  uploadPetition,
} from './helpers';
import { mockPetitionsClerkUser } from '@shared/test/mockAuthUsers';
import { upsertWorkItems } from '@web-api/persistence/postgres/workitems/upsertWorkItems';
import { upsertDocketEntries } from '@web-api/persistence/postgres/docketEntries/upsertDocketEntries';

describe('verify old sent work items do not show up in the outbox', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('shows only test-owned sent work items within the configured retention period', async () => {
    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const caseDetail = await uploadPetition(cerebralTest);
    expect(caseDetail.docketNumber).toBeDefined();

    const mockUser = {
      ...mockPetitionsClerkUser,
      userId: '3805d1ab-18d0-43ec-bafb-654e83405416',
    };

    const applicationContext = applicationContextFactory(mockUser);
    const daysToRetrieveKey =
      applicationContext.getConstants().CONFIGURATION_ITEM_KEYS
        .SECTION_OUTBOX_NUMBER_OF_DAYS.key;

    const daysToRetrieveRecord = await getFeatureFlagValues([
      daysToRetrieveKey,
    ]);
    const { current: daysToRetrieve } = daysToRetrieveRecord[0].value;

    const CREATED_N_PLUS_1_DAYS_AGO = applicationContext
      .getUtilities()
      .calculateISODate({ howMuch: (daysToRetrieve + 1) * -1, units: 'days' });
    const CREATED_N_DAYS_AGO = applicationContext
      .getUtilities()
      .calculateISODate({ howMuch: daysToRetrieve * -1, units: 'days' });
    const CREATED_N_MINUS_1_DAYS_AGO = applicationContext
      .getUtilities()
      .calculateISODate({ howMuch: (daysToRetrieve - 1) * -1, units: 'days' });

    const workItemIdNMinus1 = applicationContext.getUniqueId();
    const workItemIdN = applicationContext.getUniqueId();
    const workItemIdNPlus1 = applicationContext.getUniqueId();
    const docketEntryId = applicationContext.getUniqueId();

    const docketEntry: RawDocketEntry = {
      docketEntryId,
      documentStorageId: docketEntryId,
      docketNumber: caseDetail.docketNumber,
      createdAt: '2019-06-25T15:14:11.924Z',
      documentType: 'Petition',
      eventCode: 'O',
      documentTitle: 'Test',
      filingDate: '2018-06-26T16:31:17.643Z',
      multiDocketedOn: [],
      isOnDocketRecord: true,
      filers: [],
      processingStatus: '',
      receivedAt: '2018-06-25T16:31:17.643Z',
      stampData: {},
    };

    const workItemNPlus1Days = {
      assigneeId: mockUser.userId,
      assigneeName: 'Test petitionsclerk1',
      associatedJudge: 'Chief Judge',
      caseStatus: CASE_STATUS_TYPES.new,
      completedAt: CREATED_N_PLUS_1_DAYS_AGO,
      completedBy: 'Test Petitionsclerk',
      completedByUserId: mockUser.userId,
      createdAt: CREATED_N_PLUS_1_DAYS_AGO,
      docketEntryId: docketEntry.docketEntryId,
      docketNumber: caseDetail.docketNumber,
      docketNumberSuffix: null,
      section: 'petitions' as const,
      sentBy: 'Test petitionsclerk1',
      sentBySection: 'petitions',
      sentByUserId: mockUser.userId,
      updatedAt: '2019-06-26T16:31:17.643Z',
      workItemId: `${workItemIdNPlus1}`,
    };

    const workItemNDays = {
      ...workItemNPlus1Days,
      completedAt: CREATED_N_DAYS_AGO,
      createdAt: CREATED_N_DAYS_AGO,
      workItemId: `${workItemIdN}`,
    };

    const workItemNMinus1Days = {
      ...workItemNPlus1Days,
      completedAt: CREATED_N_MINUS_1_DAYS_AGO,
      createdAt: CREATED_N_MINUS_1_DAYS_AGO,
      workItemId: `${workItemIdNMinus1}`,
    };

    await upsertDocketEntries([docketEntry]);
    await upsertWorkItems({
      workItems: [workItemNPlus1Days, workItemNDays, workItemNMinus1Days],
    });

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    const myOutbox = (
      await getFormattedDocumentQCMyOutbox(cerebralTest)
    ).filter(item => item.docketNumber === caseDetail.docketNumber);
    expect(myOutbox.length).toEqual(2);
    expect(
      myOutbox.find(item => item.workItemId === workItemIdNMinus1),
    ).toBeDefined();
    expect(
      myOutbox.find(item => item.workItemId === workItemIdN),
    ).toBeDefined();

    const sectionOutbox = (
      await getFormattedDocumentQCSectionOutbox(cerebralTest)
    ).filter(item => item.docketNumber === caseDetail.docketNumber);
    expect(sectionOutbox.length).toEqual(2);
    expect(
      sectionOutbox.find(item => item.workItemId === workItemIdNMinus1),
    ).toBeDefined();
    expect(
      sectionOutbox.find(item => item.workItemId === workItemIdN),
    ).toBeDefined();
  }, 250000);
});
