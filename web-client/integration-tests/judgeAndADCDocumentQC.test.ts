import { docketClerkCreatesATrialSessionOperation } from './journey/docketClerkCreatesATrialSession';
import {
  fakeFile,
  getFormattedDocumentQCSectionInbox,
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
} from './helpers';
import { petitionerFilesADocumentForCaseOperation } from './journey/petitionerFilesADocumentForCase';
import { petitionsClerkManuallyAddsCaseToCalendaredTrialSessionOperation } from './journey/petitionsClerkManuallyAddsCaseToCalendaredTrialSession';
import { petitionsClerkServesPetitionFromDocumentViewOperation } from './journey/petitionsClerkServesPetitionFromDocumentView';
import { petitionsClerkSetsATrialSessionsScheduleOperation } from './journey/petitionsClerkSetsATrialSessionsSchedule';

describe('JUDGE and ADC DOC QC: Work Item Filtering', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('routes work items for created cases to judge and ADC inboxes', async () => {
    const createdCaseDocketNumbers: string[] = [];

    for (let index = 0; index < 3; index += 1) {
      const caseDetail = await uploadPetition(cerebralTest);
      if (!caseDetail.docketNumber) {
        throw new Error('Petition upload did not return a docket number');
      }
      createdCaseDocketNumbers.push(caseDetail.docketNumber);
    }

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    for (const docketNumber of createdCaseDocketNumbers) {
      cerebralTest.docketNumber = docketNumber;
      await petitionsClerkServesPetitionFromDocumentViewOperation(cerebralTest);
    }

    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    for (const docketNumber of createdCaseDocketNumbers) {
      cerebralTest.docketNumber = docketNumber;
      await petitionerFilesADocumentForCaseOperation(cerebralTest, fakeFile);
    }

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesATrialSessionOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkSetsATrialSessionsScheduleOperation(cerebralTest);

    const { trialSessionId } = cerebralTest;
    if (!trialSessionId) {
      throw new Error('Trial session creation did not return an ID');
    }

    for (const docketNumber of createdCaseDocketNumbers.slice(0, 2)) {
      await petitionsClerkManuallyAddsCaseToCalendaredTrialSessionOperation(
        cerebralTest,
        docketNumber,
        trialSessionId,
      );
    }

    const waitForExpectedWorkItems = async (
      email: string,
      expectedCount: number,
    ): Promise<void> => {
      await loginAsOperation(cerebralTest, email);

      let matchingDocketNumbers: string[] = [];
      await waitForCondition({
        booleanExpressionCondition: async (): Promise<boolean> => {
          const inbox = await getFormattedDocumentQCSectionInbox(cerebralTest);
          matchingDocketNumbers = inbox
            .filter(workItem =>
              createdCaseDocketNumbers.includes(workItem.docketNumber),
            )
            .map(workItem => workItem.docketNumber);
          return matchingDocketNumbers.length === expectedCount;
        },
        maxWait: 120000,
      });

      expect(matchingDocketNumbers).toHaveLength(expectedCount);
    };

    await refreshElasticsearchIndex();
    await waitForExpectedWorkItems('judgecohen@example.com', 2);
    await waitForExpectedWorkItems('adc@example.com', 1);
  }, 1800000);
});
