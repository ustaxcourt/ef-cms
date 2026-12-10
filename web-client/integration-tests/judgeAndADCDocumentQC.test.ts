import { docketClerkCreatesATrialSession } from './journey/docketClerkCreatesATrialSession';
import { docketClerkViewsTrialSessionList } from './journey/docketClerkViewsTrialSessionList';
import {
  fakeFile,
  getFormattedDocumentQCSectionInbox,
  loginAs,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
} from './helpers';
import { petitionerFilesADocumentForCase } from './journey/petitionerFilesADocumentForCase';
import { petitionsClerkManuallyAddsCaseToCalendaredTrialSession } from './journey/petitionsClerkManuallyAddsCaseToCalendaredTrialSession';
import { petitionsClerkServesPetitionFromDocumentView } from './journey/petitionsClerkServesPetitionFromDocumentView';
import { petitionsClerkSetsATrialSessionsSchedule } from './journey/petitionsClerkSetsATrialSessionsSchedule';

describe('JUDGE and ADC DOC QC: Work Item Filtering', () => {
  const cerebralTest = setupTest();

  cerebralTest.createdCases = [];

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  loginAs(cerebralTest, 'petitioner@example.com');
  for (let index = 0; index <= 2; index++) {
    it(`Create case ${index}`, async () => {
      const caseDetail = await uploadPetition(cerebralTest);
      expect(caseDetail.docketNumber).toBeDefined();
      cerebralTest.createdCases.push(caseDetail.docketNumber);
      cerebralTest.docketNumber = caseDetail.docketNumber;
    });
    loginAs(cerebralTest, 'petitionsclerk@example.com');
    petitionsClerkServesPetitionFromDocumentView(cerebralTest);

    loginAs(cerebralTest, 'petitioner@example.com');
    petitionerFilesADocumentForCase(cerebralTest, fakeFile);
  }

  loginAs(cerebralTest, 'docketclerk@example.com');
  docketClerkCreatesATrialSession(cerebralTest);
  docketClerkViewsTrialSessionList(cerebralTest);

  loginAs(cerebralTest, 'petitionsclerk@example.com');
  petitionsClerkSetsATrialSessionsSchedule(cerebralTest);
  petitionsClerkManuallyAddsCaseToCalendaredTrialSession(cerebralTest, 0);
  petitionsClerkManuallyAddsCaseToCalendaredTrialSession(cerebralTest, 1);

  loginAs(cerebralTest, 'judgecohen@example.com');
  it("Get judge's document qc section inbox after", async () => {
    await refreshElasticsearchIndex();
    const inbox = await getFormattedDocumentQCSectionInbox(cerebralTest);
    const createdCaseWorkItems = inbox.filter(workItem =>
      cerebralTest.createdCases.includes(workItem.docketNumber),
    );
    expect(createdCaseWorkItems).toHaveLength(2);
  });

  loginAs(cerebralTest, 'adc@example.com');
  it("Get adc's document qc section inbox after", async () => {
    const inbox = await getFormattedDocumentQCSectionInbox(cerebralTest);
    const createdCaseWorkItems = inbox.filter(workItem =>
      cerebralTest.createdCases.includes(workItem.docketNumber),
    );
    expect(createdCaseWorkItems).toHaveLength(1);
  });
});
