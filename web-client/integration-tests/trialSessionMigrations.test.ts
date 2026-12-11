import {
  COUNTRY_TYPES,
  PARTY_TYPES,
} from '../../shared/src/business/entities/EntityConstants';
import { docketClerkSetsCaseReadyForTrialOperation } from './journey/docketClerkSetsCaseReadyForTrial';
import {
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
} from './helpers';
import { petitionsClerkManuallyAddsCaseToCalendaredTrialSessionOperation } from './journey/petitionsClerkManuallyAddsCaseToCalendaredTrialSession';
import { petitionsClerkSubmitsCaseToIrsOperation } from './journey/petitionsClerkSubmitsCaseToIrs';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { createTrialSession } from '@web-api/persistence/postgres/trialSessions/createTrialSession';
import { deleteTrialSession } from '@web-api/persistence/postgres/trialSessions/deleteTrialSession';
import { getTrialSessionById } from '@web-api/persistence/postgres/trialSessions/getTrialSessionById';

describe('Trial session migration journey', () => {
  const cerebralTest = setupTest();

  const trialLocation = 'Memphis, Tennessee';
  let testTrialSessionId: string | undefined;
  let testDocketNumber: string | undefined;

  beforeEach(async () => {
    await refreshElasticsearchIndex();
  });

  afterAll(async () => {
    try {
      if (testDocketNumber && testTrialSessionId) {
        await loginAsOperation(cerebralTest, 'docketclerk@example.com');
        await cerebralTest.runSequence('gotoCaseDetailSequence', {
          docketNumber: testDocketNumber,
        });

        if (
          cerebralTest.getState('caseDetail.trialSessionId') ===
          testTrialSessionId
        ) {
          await cerebralTest.runSequence(
            'openRemoveFromTrialSessionModalSequence',
          );
          await cerebralTest.runSequence('updateModalValueSequence', {
            key: 'disposition',
            value: 'Test cleanup',
          });
          await cerebralTest.runSequence('removeCaseFromTrialSequence');
        }
      }
    } finally {
      cerebralTest.closeSocket();
      if (testTrialSessionId) {
        await deleteTrialSession({ trialSessionId: testTrialSessionId });
      }
    }
  });

  it('calendars a test-owned case in the migrated trial session', async () => {
    const migratedTrialSessionId = '959c4338-0fac-42eb-b0eb-d53b8d0195fb';
    const migratedTrialSession = await getTrialSessionById({
      trialSessionId: migratedTrialSessionId,
    });

    if (!migratedTrialSession) {
      throw new Error('Migrated trial session fixture was not found');
    }

    expect(migratedTrialSession.trialLocation).toEqual(trialLocation);
    const createdTrialSessionId = applicationContext.getUniqueId();
    testTrialSessionId = createdTrialSessionId;
    await createTrialSession({
      trialSession: {
        ...migratedTrialSession,
        caseOrder: [],
        paperServicePdfs: [],
        trialSessionId: createdTrialSessionId,
      },
    });
    cerebralTest.trialSessionId = createdTrialSessionId;

    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const caseDetail = await uploadPetition(cerebralTest, {
      contactSecondary: {
        address1: '734 Cowley Parkway',
        city: 'Amazing',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'Jimothy Schultz',
        phone: '+1 (884) 358-9729',
        postalCode: '77546',
        state: 'AZ',
      },
      partyType: PARTY_TYPES.petitionerSpouse,
      preferredTrialCity: trialLocation,
    });
    expect(caseDetail.docketNumber).toBeDefined();
    testDocketNumber = caseDetail.docketNumber;
    cerebralTest.docketNumber = caseDetail.docketNumber;

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkSubmitsCaseToIrsOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkSetsCaseReadyForTrialOperation(cerebralTest);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await petitionsClerkManuallyAddsCaseToCalendaredTrialSessionOperation(
      cerebralTest,
      caseDetail.docketNumber,
      cerebralTest.trialSessionId,
    );

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: caseDetail.docketNumber,
    });

    expect(cerebralTest.getState('caseDetail.trialSessionId')).toEqual(
      createdTrialSessionId,
    );
    expect(cerebralTest.getState('caseDetail.trialLocation')).toEqual(
      trialLocation,
    );
  }, 600000);
});
