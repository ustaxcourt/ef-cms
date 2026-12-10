import {
  getFormattedDocumentQCMyInbox,
  getFormattedDocumentQCSectionInbox,
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
} from './helpers';

describe('Petitions Clerk Document QC Journey', () => {
  const cerebralTest = setupTest();
  const caseCreationCount = 3;

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('creates and assigns only its own petition work items', async () => {
    await loginAsOperation(cerebralTest, 'petitioner@example.com');

    const docketNumbers: string[] = [];
    for (let index = 0; index < caseCreationCount; index += 1) {
      const caseDetail = await uploadPetition(cerebralTest);
      if (!caseDetail.docketNumber) {
        throw new Error('Petition upload did not return a docket number');
      }
      docketNumbers.push(caseDetail.docketNumber);
    }

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await waitForCondition({
      booleanExpressionCondition: async (): Promise<boolean> => {
        await refreshElasticsearchIndex();
        const sectionInbox =
          await getFormattedDocumentQCSectionInbox(cerebralTest);
        return docketNumbers.every(docketNumber =>
          sectionInbox.some(workItem => workItem.docketNumber === docketNumber),
        );
      },
      maxWait: 120000,
    });

    const sectionInbox = await getFormattedDocumentQCSectionInbox(cerebralTest);
    const ownWorkItems = sectionInbox.filter(workItem =>
      docketNumbers.includes(workItem.docketNumber),
    );
    expect(ownWorkItems).toHaveLength(caseCreationCount);

    const currentUserId = cerebralTest.getState('user.userId');
    const selectedWorkItems = ownWorkItems.map(workItem => ({
      workItemId: workItem.workItemId,
    }));
    cerebralTest.setState('assigneeId', currentUserId);
    cerebralTest.setState('assigneeName', 'Petitions Clerk1');
    cerebralTest.setState('selectedWorkItems', selectedWorkItems);

    const result = await cerebralTest.runSequence(
      'assignSelectedWorkItemsSequence',
    );
    for (const { workItemId } of selectedWorkItems) {
      const workItem = result.state.workQueue.find(
        item => item.workItemId === workItemId,
      );
      expect(workItem?.assigneeId).toBe(currentUserId);
    }

    await waitForCondition({
      booleanExpressionCondition: async (): Promise<boolean> => {
        const myInbox = await getFormattedDocumentQCMyInbox(cerebralTest);
        return docketNumbers.every(docketNumber =>
          myInbox.some(item => item.docketNumber === docketNumber),
        );
      },
      maxWait: 30000,
    });

    const myInbox = await getFormattedDocumentQCMyInbox(cerebralTest);
    const assignedItems = myInbox.filter(item =>
      docketNumbers.includes(item.docketNumber),
    );
    expect(assignedItems).toHaveLength(caseCreationCount);
    expect(assignedItems.every(item => item.assigneeId === currentUserId)).toBe(
      true,
    );
  }, 180000);
});
