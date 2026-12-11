import {
  CASE_STATUS_TYPES,
  CHIEF_JUDGE,
  PETITIONS_SECTION,
} from '@shared/business/entities/EntityConstants';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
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

const cerebralTest = setupTest();

describe('verify old served work items do not show up in the outbox', () => {
  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('shows only test-owned served work items within the seven-day retention period', async () => {
    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const caseDetail = await uploadPetition(cerebralTest);
    expect(caseDetail.docketNumber).toBeDefined();

    const mockUser = {
      ...mockPetitionsClerkUser,
      userId: '3805d1ab-18d0-43ec-bafb-654e83405416',
    };

    const appContext = applicationContextFactory(mockUser);

    const CREATED_8_DAYS_AGO = applicationContext
      .getUtilities()
      .calculateISODate({ howMuch: -8, units: 'days' });
    const CREATED_7_DAYS_AGO = applicationContext
      .getUtilities()
      .calculateISODate({ howMuch: -7, units: 'days' });
    const CREATED_6_DAYS_AGO = applicationContext
      .getUtilities()
      .calculateISODate({ howMuch: -6, units: 'days' });

    const workItemId6 = appContext.getUniqueId();
    const workItemId7 = appContext.getUniqueId();
    const workItemId8 = appContext.getUniqueId();
    const docketEntryId = appContext.getUniqueId();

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

    const workItem8Days = {
      assigneeId: mockUser.userId,
      assigneeName: 'Test petitionsclerk1',
      associatedJudge: CHIEF_JUDGE,
      caseStatus: CASE_STATUS_TYPES.new,
      completedAt: '2019-06-26T16:31:17.643Z',
      completedByUserId: mockUser.userId,
      createdAt: CREATED_8_DAYS_AGO,
      docketEntryId: docketEntry.docketEntryId,
      docketNumber: caseDetail.docketNumber,
      docketNumberSuffix: null,
      section: 'petitions' as const,
      sentBy: 'Test petitionsclerk1',
      sentBySection: PETITIONS_SECTION,
      sentByUserId: mockUser.userId,
      updatedAt: '2019-06-26T16:31:17.643Z',
      workItemId: `${workItemId8}`,
    };

    const workItem7Days = {
      ...workItem8Days,
      completedAt: CREATED_7_DAYS_AGO,
      createdAt: CREATED_7_DAYS_AGO,
      workItemId: `${workItemId7}`,
    };

    const workItem6Days = {
      ...workItem8Days,
      completedAt: CREATED_6_DAYS_AGO,
      createdAt: CREATED_6_DAYS_AGO,
      workItemId: `${workItemId6}`,
    };

    await upsertDocketEntries([docketEntry]);
    await upsertWorkItems({
      workItems: [workItem8Days, workItem7Days, workItem6Days],
    });

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    const myOutbox = (
      await getFormattedDocumentQCMyOutbox(cerebralTest)
    ).filter(item => item.docketNumber === caseDetail.docketNumber);
    expect(myOutbox.length).toEqual(2);
    expect(
      myOutbox.find(item => item.workItemId === workItemId6),
    ).toBeDefined();
    expect(
      myOutbox.find(item => item.workItemId === workItemId7),
    ).toBeDefined();

    const sectionOutbox = (
      await getFormattedDocumentQCSectionOutbox(cerebralTest)
    ).filter(item => item.docketNumber === caseDetail.docketNumber);
    expect(sectionOutbox.length).toEqual(2);
    expect(
      sectionOutbox.find(item => item.workItemId === workItemId6),
    ).toBeDefined();
    expect(
      sectionOutbox.find(item => item.workItemId === workItemId7),
    ).toBeDefined();
  }, 250000);
});
