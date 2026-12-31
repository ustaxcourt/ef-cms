import { MOCK_CASE } from '@shared/test/mockCase';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { docketClerkUser, petitionsClerkUser } from '@shared/test/mockUsers';
import { formattedCaseDetail as formattedCaseDetailComputed } from './formattedCaseDetail';
import { getUserPermissions } from '@web-client/authorization/getUserPermissions';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../../withAppContext';
import { mockPetitioners } from '@web-client/presenter/computeds/mockFormattedCaseDetailTestFixtures';

describe('formattedCaseDetail', () => {
  const { STATUS_TYPES } = applicationContext.getConstants();

  const formattedCaseDetail = withAppContextDecorator(
    formattedCaseDetailComputed,
    {
      ...applicationContext,
    },
  );

  const getBaseState = user => {
    return {
      permissions: getUserPermissions(user),
      user,
    };
  };

  it('does not error and returns expected empty values on empty caseDetail', () => {
    const result = runCompute(formattedCaseDetail, {
      state: {
        ...getBaseState(petitionsClerkUser),
        caseDetail: {
          docketEntries: [],
          petitioners: mockPetitioners,
        },
      },
    });
    expect(result).toMatchObject({});
  });

  describe('consolidatedCases', () => {
    it('should format consolidated cases if they exist', () => {
      const caseDetail = {
        ...MOCK_CASE,
        associatedJudge: 'Judge Judy',
        consolidatedCases: [
          {
            associatedJudge: 'Roslindis Angelino',
            correspondence: [],
            docketEntries: [],
            status: STATUS_TYPES.calendared,
            trialDate: '2018-12-11T05:00:00Z',
            trialLocation: 'Flavortown',
            trialSessionId: '123',
          },
        ],
      };

      const result = runCompute(formattedCaseDetail, {
        state: {
          ...getBaseState(petitionsClerkUser),
          caseDetail,
          validationErrors: {},
        },
      });

      expect(result.consolidatedCases).toBeDefined();
      expect(result.consolidatedCases.length).toEqual(1);
    });

    it('should default consolidatedCases to an empty array if they do not exist', () => {
      const caseDetail = {
        ...MOCK_CASE,
        consolidatedCases: undefined,
      };

      const result = runCompute(formattedCaseDetail, {
        state: {
          ...getBaseState(petitionsClerkUser),
          caseDetail,
          validationErrors: {},
        },
      });

      expect(result.consolidatedCases).toBeDefined();
      expect(result.consolidatedCases).toEqual([]);
    });
  });

  it('should sort hearings by the addedToSessionAt field', () => {
    const result = runCompute(formattedCaseDetail, {
      state: {
        caseDetail: {
          ...MOCK_CASE,
          docketNumber: '123-45',
          hearings: [
            {
              trialSessionId: '234',
            },
            {
              trialSessionId: '123',
            },
            {
              trialSessionId: '345',
            },
          ],
        },
        ...getBaseState(docketClerkUser),
        trialSessionId: '987',
        trialSessions: [
          {
            caseOrder: [
              {
                addedToSessionAt: '2019-04-19T17:29:13.120Z',
                calendarNotes: 'SECOND',
                docketNumber: '123-45',
              },
            ],
            trialSessionId: '234',
          },
          {
            caseOrder: [
              {
                addedToSessionAt: '2018-04-19T17:29:13.120Z',
                calendarNotes: 'FIRST',
                docketNumber: '123-45',
              },
            ],
            trialSessionId: '123',
          },
          {
            caseOrder: [
              {
                addedToSessionAt: '2020-04-19T17:29:13.120Z',
                calendarNotes: 'THIRD',
                docketNumber: '123-45',
              },
            ],
            trialSessionId: '345',
          },
          {
            caseOrder: [
              {
                addedToSessionAt: '2018-05-19T17:29:13.120Z',
                calendarNotes: 'CASE TRIAL SESSION',
                docketNumber: '123-45',
              },
            ],
            trialSessionId: '987',
          },
        ],
      },
    });

    expect(result.hearings[0]).toMatchObject({
      addedToSessionAt: '2018-04-19T17:29:13.120Z',
      calendarNotes: 'FIRST',
      trialSessionId: '123',
    });

    expect(result.hearings[1]).toMatchObject({
      addedToSessionAt: '2019-04-19T17:29:13.120Z',
      calendarNotes: 'SECOND',
      trialSessionId: '234',
    });

    expect(result.hearings[2]).toMatchObject({
      addedToSessionAt: '2020-04-19T17:29:13.120Z',
      calendarNotes: 'THIRD',
      trialSessionId: '345',
    });
  });

  it('should set contactTypeDisplay on a contact/petitioner', () => {
    const result = runCompute(formattedCaseDetail, {
      state: {
        ...getBaseState(petitionsClerkUser),
        caseDetail: {
          ...MOCK_CASE,
          petitioners: [
            {
              address1: '123 Testing St',
              city: 'Chicago',
              contactId: '8f21988b-e1c8-413b-a503-e59fd935d481',
              contactType: 'participant',
              countryType: 'domestic',
              entityName: 'Petitioner',
              isAddressSealed: false,
              name: 'John Johnson',
              phone: '5555555555',
              postalCode: '61234',
              sealedAndUnavailable: false,
              serviceIndicator: 'Paper',
              state: 'IL',
            },
          ],
        },
      },
    });

    expect(result.petitioners[0]).toMatchObject({
      displayName: 'John Johnson, Participant',
    });
  });

  it('should set isCurrentUser to true if the contactId matches the user.userId', () => {
    const result = runCompute(formattedCaseDetail, {
      state: {
        ...getBaseState(petitionsClerkUser),
        caseDetail: {
          ...MOCK_CASE,
          petitioners: [
            {
              contactId: petitionsClerkUser.userId,
            },
          ],
        },
      },
    });

    expect(result.petitioners[0].isCurrentUser).toBeTruthy();
  });

  it('should set isStjEligibleText to Eligible when the case isStjEligible', () => {
    const result = runCompute(formattedCaseDetail, {
      state: {
        ...getBaseState(petitionsClerkUser),
        caseDetail: {
          ...MOCK_CASE,
          isStjEligible: true,
          petitioners: [
            {
              contactId: petitionsClerkUser.userId,
            },
          ],
        },
      },
    });

    expect(result.isStjEligibleText).toEqual('Eligible');
  });

  it('should set isStjEligibleText to Not Eligible when the case not isStjEligible', () => {
    const result = runCompute(formattedCaseDetail, {
      state: {
        ...getBaseState(petitionsClerkUser),
        caseDetail: {
          ...MOCK_CASE,
          isStjEligible: false,
          petitioners: [
            {
              contactId: petitionsClerkUser.userId,
            },
          ],
        },
      },
    });

    expect(result.isStjEligibleText).toEqual('Not Eligible');
  });

  it('should set isStjEligibleText to blank when isStjEligible is undefined', () => {
    const result = runCompute(formattedCaseDetail, {
      state: {
        ...getBaseState(petitionsClerkUser),
        caseDetail: {
          ...MOCK_CASE,
          isStjEligible: undefined,
          petitioners: [
            {
              contactId: petitionsClerkUser.userId,
            },
          ],
        },
      },
    });

    expect(result.isStjEligibleText).toEqual('');
  });
});
