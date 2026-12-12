import {
  COUNTRY_TYPES,
  PARTY_TYPES,
  SESSION_STATUS_TYPES,
} from '../../shared/src/business/entities/EntityConstants';
import { MOCK_TRIAL_STANDALONE_REMOTE } from '../../shared/src/test/mockTrial';
import { formattedTrialSessionDetails } from '../src/presenter/computeds/formattedTrialSessionDetails';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';
import {
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
} from './helpers';
import axios from 'axios';

describe('Docket clerk standalone remote trial session journey', () => {
  const cerebralTest = setupTest();

  const axiosInstance = axios.create({
    headers: {
      Authorization:
        // mocked admissions clerk user
        'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJlbWFpbCI6ImFkbWlzc2lvbnNjbGVya0BleGFtcGxlLmNvbSIsIm5hbWUiOiJUZXN0IEFkbWlzc2lvbnMgQ2xlcmsiLCJyb2xlIjoiYWRtaXNzaW9uc2NsZXJrIiwic2VjdGlvbiI6ImFkbWlzc2lvbnMiLCJjdXN0b206dXNlcklkIjoiOWQ3ZDYzYjctZDdhNS00OTA1LWJhODktZWY3MWJmMzAwNTdmIiwiY3VzdG9tOnJvbGUiOiJhZG1pc3Npb25zY2xlcmsiLCJzdWIiOiI5ZDdkNjNiNy1kN2E1LTQ5MDUtYmE4OS1lZjcxYmYzMDA1N2YiLCJpYXQiOjE2MDk0NDU1MjZ9.0SHlDNenfsLo4GJ6aC6Utwxh6ec0NCYDG0fLhcqhYAs',
      'Content-Type': 'application/json',
    },
    timeout: 2000,
  });

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('creates, updates, and closes its own standalone remote trial session', async () => {
    const trialSession = {
      ...MOCK_TRIAL_STANDALONE_REMOTE,
      trialSessionId: cerebralTest.applicationContext.getUniqueId(),
    };
    const { data: createdTrialSession } = await axiosInstance.post(
      'http://localhost:4000/trial-sessions',
      trialSession,
    );
    expect(createdTrialSession.trialSessionId).toEqual(
      trialSession.trialSessionId,
    );

    cerebralTest.lastCreatedTrialSessionId = trialSession.trialSessionId;
    await refreshElasticsearchIndex();

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId: trialSession.trialSessionId,
    });

    const formattedTrialSession = runCompute(
      withAppContextDecorator(formattedTrialSessionDetails),
      {
        state: cerebralTest.getState(),
      },
    );
    expect(formattedTrialSession.sessionStatus).toEqual('Open');
    expect(formattedTrialSession.startTime).toEqual('13:00');
    expect(formattedTrialSession.sessionScope).toEqual('Standalone Remote');

    const caseDetail = await uploadPetition(cerebralTest, {
      contactSecondary: {
        address1: '734 Cowley Parkway',
        city: 'Somewhere',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'NOTAREALNAMEFORTESTING',
        phone: '+1 (884) 358-9729',
        postalCode: '77546',
        state: 'CT',
      },
      partyType: PARTY_TYPES.petitionerSpouse,
    });
    if (!caseDetail.docketNumber) {
      throw new Error('Petition upload did not return a docket number');
    }
    cerebralTest.docketNumber = caseDetail.docketNumber;

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: caseDetail.docketNumber,
    });
    await cerebralTest.runSequence('openAddToTrialModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'showAllLocations',
      value: true,
    });
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'trialSessionId',
      value: trialSession.trialSessionId,
    });
    await cerebralTest.runSequence('addCaseToTrialSessionSequence');
    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId: trialSession.trialSessionId,
    });

    const caseOrder = cerebralTest.getState('trialSession.caseOrder') || [];
    const caseFromCaseOrder = caseOrder.find(
      entry => entry.docketNumber === caseDetail.docketNumber,
    );
    if (!caseFromCaseOrder) {
      throw new Error(
        `Case ${caseDetail.docketNumber} was not added to the trial session`,
      );
    }
    expect(caseFromCaseOrder.calendarNotes).toBeUndefined();

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: caseDetail.docketNumber,
    });
    await cerebralTest.runSequence('openRemoveFromTrialSessionModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'disposition',
      value: 'Test disposition',
    });
    await cerebralTest.runSequence('removeCaseFromTrialSequence');
    await cerebralTest.runSequence('gotoTrialSessionsSequence');

    let { trialSessions } = cerebralTest.getState().trialSessionsPage;
    let listedTrialSession = trialSessions.find(
      session => session.trialSessionId === trialSession.trialSessionId,
    );
    if (!listedTrialSession) {
      throw new Error(
        'Created trial session was not in the trial session list',
      );
    }
    expect(listedTrialSession.sessionStatus).not.toEqual(
      SESSION_STATUS_TYPES.closed,
    );

    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId: trialSession.trialSessionId,
    });
    expect(cerebralTest.getState('currentPage')).toEqual('TrialSessionDetails');
    await cerebralTest.runSequence('closeTrialSessionSequence');
    await cerebralTest.runSequence('gotoTrialSessionsSequence');

    ({ trialSessions } = cerebralTest.getState().trialSessionsPage);
    listedTrialSession = trialSessions.find(
      session => session.trialSessionId === trialSession.trialSessionId,
    );
    if (!listedTrialSession) {
      throw new Error('Closed trial session was not in the trial session list');
    }
    expect(listedTrialSession.sessionStatus).toEqual(
      SESSION_STATUS_TYPES.closed,
    );

    await cerebralTest.runSequence('gotoTrialSessionDetailSequence', {
      trialSessionId: trialSession.trialSessionId,
    });
    const closedTrialSession = runCompute(
      withAppContextDecorator(formattedTrialSessionDetails),
      {
        state: cerebralTest.getState(),
      },
    );
    expect(closedTrialSession.sessionStatus).toEqual('Closed');
  }, 180000);
});
