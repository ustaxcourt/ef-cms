import '@web-api/persistence/postgres/caseCorrespondences/mocks.jest';
import '@web-api/persistence/postgres/caseDeadlines/mocks.jest';
import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/docketEntries/mocks.jest';
import '@web-api/persistence/postgres/trialSessions/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
jest.mock('@shared/business/entities/CaseDeadline');
jest.mock('@web-api/persistence/postgres/messages/getMessagesByDocketNumber');
jest.mock('@web-api/persistence/postgres/messages/upsertMessages');
jest.mock(
  '@web-api/persistence/postgres/cases/userOnCase/disassociateUsersFromCases',
);
import { removeCasesFromHearings as removeCasesFromHearingsMock } from '@web-api/persistence/postgres/trialSessions/removeCasesFromHearings';
import { Case } from '@shared/business/entities/cases/Case';
import { CaseDeadline } from '@shared/business/entities/CaseDeadline';
import {
  CASE_TYPES_MAP,
  PENALTY_TYPES,
  PROCEDURE_TYPES_MAP,
} from '@shared/business/entities/EntityConstants';
import { MOCK_CASE } from '@shared/test/mockCase';
import { MOCK_DOCUMENTS } from '@shared/test/mockDocketEntry';
import { MOCK_TRIAL_INPERSON } from '@shared/test/mockTrial';
import { docketClerkUser } from '@shared/test/mockUsers';
import { getCaseDeadlinesByDocketNumber as getCaseDeadlinesByDocketNumberMock } from '@web-api/persistence/postgres/caseDeadlines/getCaseDeadlinesByDocketNumber';
import { getMessagesByDocketNumber as getMessagesByDocketNumberMock } from '@web-api/persistence/postgres/messages/getMessagesByDocketNumber';
import { mockDocketClerkUser } from '@shared/test/mockAuthUsers';
import { updateCaseAndAssociations } from './updateCaseAndAssociations';
import { upsertMessages as upsertMessagesMock } from '@web-api/persistence/postgres/messages/upsertMessages';
import { upsertCaseCorrespondences as upsertCaseCorrespondencesMock } from '@web-api/persistence/postgres/caseCorrespondences/upsertCaseCorrespondences';
import { upsertCaseDeadlines as upsertCaseDeadlinesMock } from '@web-api/persistence/postgres/caseDeadlines/upsertCaseDeadlines';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { MOCK_MESSAGE } from '@shared/test/mockMessage';
import { upsertCases as upsertCasesMock } from '@web-api/persistence/postgres/cases/upsertCases';
import { getUniqueId } from '@shared/sharedAppContext';
import { upsertDocketEntries as upsertDocketEntriesMock } from '@web-api/persistence/postgres/docketEntries/upsertDocketEntries';
import { disassociateUsersFromCases as disassociateUsersFromCasesMock } from '@web-api/persistence/postgres/cases/userOnCase/disassociateUsersFromCases';
import { associateUsersWithCases as associateUsersWithCasesMock } from '@web-api/persistence/postgres/cases/userOnCase/associateUsersWithCases';

describe('updateCaseAndAssociations', () => {
  let validMockCase;

  const disassociateUsersFromCases = jest.mocked(
    disassociateUsersFromCasesMock,
  );
  const associateUsersWithCases = jest.mocked(associateUsersWithCasesMock);
  const upsertDocketEntries = jest.mocked(upsertDocketEntriesMock);
  const removeCasesFromHearings = jest.mocked(removeCasesFromHearingsMock);
  const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
  const upsertCases = jest.mocked(upsertCasesMock);
  const getMessagesByDocketNumber = getMessagesByDocketNumberMock as jest.Mock;
  const upsertMessages = upsertMessagesMock as jest.Mock;
  const upsertCaseDeadlines = upsertCaseDeadlinesMock as jest.Mock;
  const getCaseDeadlinesByDocketNumber =
    getCaseDeadlinesByDocketNumberMock as jest.Mock;
  const upsertCaseCorrespondences = upsertCaseCorrespondencesMock as jest.Mock;

  beforeAll(() => {
    validMockCase = new Case(
      {
        ...MOCK_CASE,
        hasPendingItems: true,
        archivedCorrespondences: [
          {
            correspondenceId: '95a84f02-23e6-4fff-9770-41f655f972a3',
            docketNumber: MOCK_CASE.docketNumber,
            documentTitle: 'Inverted Yield Curve',
            filedByRole: docketClerkUser.role,
            userId: docketClerkUser.userId,
          },
        ],
        correspondence: [
          {
            correspondenceId: 'b7a6b14a-e4bd-4a20-9b6a-83674b36a162',
            docketNumber: MOCK_CASE.docketNumber,
            documentTitle: 'Deflationary Spending',
            filedByRole: docketClerkUser.role,
            userId: docketClerkUser.userId,
          },
        ],
      },
      { authorizedUser: mockDocketClerkUser },
    )
      .validate()
      .toRawObject();

    (CaseDeadline.validateRawCollection as jest.Mock).mockReturnValue([
      { some: 'deadline' },
    ]);
    getCaseByDocketNumber.mockResolvedValue(validMockCase);
  });

  beforeEach(() => {
    getCaseDeadlinesByDocketNumber.mockResolvedValue([]);
  });

  it('gets the old case before passing it to updateCase persistence method', async () => {
    const caseToUpdate = {
      ...validMockCase,
    };
    const oldCase = {
      ...validMockCase,
    };
    getCaseByDocketNumber.mockResolvedValue(oldCase);

    await updateCaseAndAssociations({
      authorizedUser: undefined,
      caseToUpdate,
    });

    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(upsertCases).toHaveBeenCalled();

    expect(upsertCases.mock.calls[0][0]).toMatchObject([caseToUpdate]);
  });

  it('always sends valid entities to the updateCase persistence method', async () => {
    await updateCaseAndAssociations({
      authorizedUser: mockDocketClerkUser,
      caseToUpdate: validMockCase,
    });
    expect(getCaseByDocketNumber).toHaveBeenCalled();
    expect(upsertCases).toHaveBeenCalled();
    const updatedCase = upsertCases.mock.calls[0][0][0];

    // TODO: isValidated is not typed
    // @ts-ignore
    expect(updatedCase.isValidated).toBe(true);
  });

  it('does not attempt to make any update calls to persistence if any queries to persistence fail', async () => {
    getCaseDeadlinesByDocketNumber.mockRejectedValue(
      new Error('query problem'),
    );

    await expect(
      updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...validMockCase,
          associatedJudge: 'Judge Arnold',
          associatedJudgeId: '98d550c5-76d5-4f3a-9ce8-689b5c4a1b36',
        },
      }),
    ).rejects.toThrow('query problem');

    // updateCaseDocketEntries
    expect(upsertDocketEntries).not.toHaveBeenCalled();

    // updateCaseMessages
    expect(upsertMessages).not.toHaveBeenCalled();

    // updateCorrespondence
    expect(upsertCaseCorrespondences).not.toHaveBeenCalled();

    // updateHearings
    expect(removeCasesFromHearings).not.toHaveBeenCalled();

    // users
    expect(associateUsersWithCases).not.toHaveBeenCalled();
    expect(disassociateUsersFromCases).not.toHaveBeenCalled();

    // updateCaseDeadlines
    expect(upsertCaseDeadlines).not.toHaveBeenCalled();

    // update the case itself, final persistence call
    expect(upsertCases).not.toHaveBeenCalled();
  });

  it('updates hearings, removing old ones from the given case', async () => {
    const trialSessionIds = [getUniqueId(), getUniqueId(), getUniqueId()];

    const { docketNumber } = validMockCase;
    const caseToUpdate = {
      ...validMockCase,
      docketNumber,
      hearings: [
        { ...MOCK_TRIAL_INPERSON, trialSessionId: trialSessionIds[0] },
      ],
    };
    const oldCase = {
      ...validMockCase,
      docketNumber,
      hearings: [
        { ...MOCK_TRIAL_INPERSON, trialSessionId: trialSessionIds[0] },
        { ...MOCK_TRIAL_INPERSON, trialSessionId: trialSessionIds[1] },
        { ...MOCK_TRIAL_INPERSON, trialSessionId: trialSessionIds[2] },
      ],
    };

    getCaseByDocketNumber.mockResolvedValue(oldCase);

    await updateCaseAndAssociations({
      authorizedUser: mockDocketClerkUser,
      caseToUpdate,
    });

    expect(upsertCases.mock.calls[0][0]).toMatchObject([caseToUpdate]);
    expect(removeCasesFromHearings).toHaveBeenCalled();
    expect(removeCasesFromHearings.mock.calls[0][0]).toMatchObject({
      trialSessionCases: [
        { docketNumber, trialSessionId: trialSessionIds[1] },
        { docketNumber, trialSessionId: trialSessionIds[2] },
      ],
    });
  });

  it('should not run other database operations if transaction fails', async () => {
    upsertCases.mockRejectedValueOnce(new Error('Database error'));

    await expect(
      updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...validMockCase,
          associatedJudge: 'Judge Arnold',
          associatedJudgeId: '98d550c5-76d5-4f3a-9ce8-689b5c4a1b36',
        },
      }),
    ).rejects.toThrow('Database error');

    // updateCaseDocketEntries
    expect(upsertDocketEntries).not.toHaveBeenCalled();

    // updateCaseMessages
    expect(upsertMessages).not.toHaveBeenCalled();

    // updateCorrespondence
    expect(upsertCaseCorrespondences).not.toHaveBeenCalled();

    // updateHearings
    expect(removeCasesFromHearings).not.toHaveBeenCalled();

    // users
    expect(associateUsersWithCases).not.toHaveBeenCalled();
    expect(disassociateUsersFromCases).not.toHaveBeenCalled();

    // updateCaseDeadlines
    expect(upsertCaseDeadlines).not.toHaveBeenCalled();
  });

  describe('docket entries', () => {
    it('does not call upsertDocketEntries if all docket entries are unchanged', async () => {
      const oldCase = {
        ...validMockCase,
        archivedDocketEntries: MOCK_DOCUMENTS,
        docketEntries: MOCK_DOCUMENTS,
      };
      const caseToUpdate = {
        ...oldCase,
        archivedDocketEntries: MOCK_DOCUMENTS,
        docketEntries: MOCK_DOCUMENTS,
      };

      getCaseByDocketNumber.mockResolvedValue(caseToUpdate);

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate,
      });

      expect(upsertDocketEntries).toHaveBeenCalledWith([]);
      expect(upsertCases.mock.calls[0][0]).toMatchObject([caseToUpdate]);
    });

    it('calls upsertDocketEntries for each docket entry which has been added or changed', async () => {
      const oldCase = {
        ...MOCK_CASE,
        archivedDocketEntries: [MOCK_DOCUMENTS[0]],
        docketEntries: [MOCK_DOCUMENTS[0]],
      };

      const caseToUpdate = {
        ...oldCase,
        archivedDocketEntries: [
          { ...MOCK_DOCUMENTS[0], documentTitle: 'Updated Archived Entry' },
          { ...MOCK_DOCUMENTS[1], documentTitle: 'New Archived Entry' },
        ],
        docketEntries: [
          { ...MOCK_DOCUMENTS[0], documentTitle: 'Updated Docket Entry' },
          { ...MOCK_DOCUMENTS[1], documentTitle: 'New Docket Entry' },
        ],
      };

      getCaseByDocketNumber.mockResolvedValue(oldCase);

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate,
      });

      expect(upsertCases.mock.calls[0][0][0].docketEntries).toMatchObject(
        caseToUpdate.docketEntries,
      );
      expect(
        upsertCases.mock.calls[0][0][0].archivedDocketEntries,
      ).toMatchObject(caseToUpdate.archivedDocketEntries);
      expect(upsertDocketEntries).toHaveBeenCalledTimes(2);
    });

    it('should not compare work item differences when comparing docket entries', async () => {
      const oldCase = {
        ...validMockCase,
        archivedDocketEntries: MOCK_DOCUMENTS,
        docketEntries: MOCK_DOCUMENTS.map(d => ({
          ...d,
          workItemId: 'someId',
          qcComplete: false,
          qcViewed: false,
        })),
      };
      const caseToUpdate = {
        ...oldCase,
        archivedDocketEntries: MOCK_DOCUMENTS,
        docketEntries: MOCK_DOCUMENTS.map(d => ({
          ...d,
          workItemId: 'someOtherId',
          qcComplete: true,
          qcViewed: true,
        })),
      };

      getCaseByDocketNumber.mockResolvedValue(caseToUpdate);

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate,
      });

      expect(upsertDocketEntries).toHaveBeenCalledWith([]);
    });
  });

  describe('correspondences', () => {
    it('does not call updateCaseCorrespondence if all correspondences are unchanged', async () => {
      getCaseByDocketNumber.mockResolvedValue(validMockCase);
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: validMockCase,
      });
      expect(upsertCaseCorrespondences).toHaveBeenCalledWith([]);
    });

    it('calls updateCaseCorrespondence for each correspondence which has been added or changed', async () => {
      const caseToUpdate = {
        ...validMockCase,
        archivedCorrespondences: [
          {
            ...validMockCase.archivedCorrespondences[0],
            docketNumber: validMockCase.docketNumber,
            documentTitle: 'Updated Archived Correspondence',
          },
          {
            correspondenceId: getUniqueId(),
            docketNumber: validMockCase.docketNumber,
            documentTitle: 'New Archived Correspondence',
            userId: getUniqueId(),
          },
        ],
        correspondence: [
          {
            ...validMockCase.correspondence[0],
            docketNumber: validMockCase.docketNumber,
            documentTitle: 'Updated Correspondence',
          },
          {
            correspondenceId: getUniqueId(),
            docketNumber: validMockCase.docketNumber,
            documentTitle: 'New Correspondence',
            userId: getUniqueId(),
          },
        ],
      };

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate,
      });

      expect(upsertCaseCorrespondences).toHaveBeenCalledTimes(1);
    });
  });

  describe('IRS practitioners', () => {
    const practitionerId = getUniqueId();
    const mockCaseWithIrsPractitioners = new Case(
      {
        ...MOCK_CASE,
        irsPractitioners: [
          {
            barNumber: 'BT007',
            name: 'Bobby Tables',
            role: 'irsPractitioner',
            userId: practitionerId,
          },
        ],
      },
      { authorizedUser: mockDocketClerkUser },
    );

    beforeAll(() => {
      getCaseByDocketNumber.mockResolvedValue(mockCaseWithIrsPractitioners);
    });

    it('does not call updateIrsPractitionerOnCase or removeIrsPractitionerOnCase if all IRS practitioners are unchanged', async () => {
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: mockCaseWithIrsPractitioners,
      });
      expect(disassociateUsersFromCases).toHaveBeenCalledWith([]);
      expect(associateUsersWithCases).toHaveBeenCalledWith([]);
    });

    it('calls updateIrsPractitionerOnCase on changed entries in irsPractitioners', async () => {
      const updatedPractitioner = {
        barNumber: 'BT007',
        name: 'Robert Jables', // changed name
        role: 'irsPractitioner',
        userId: practitionerId,
      };
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...mockCaseWithIrsPractitioners,
          irsPractitioners: [updatedPractitioner],
        },
      });

      expect(disassociateUsersFromCases).toHaveBeenCalledWith([]);
      expect(associateUsersWithCases).toHaveBeenCalled();
      expect(associateUsersWithCases.mock.calls[0][0][0]).toMatchObject({
        docketNumber: validMockCase.docketNumber,
        userId: practitionerId,
      });
    });

    it('removes an irsPractitioner from a case with existing irsPractitioners', async () => {
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...mockCaseWithIrsPractitioners,
          irsPractitioners: [],
        },
      });

      expect(associateUsersWithCases).toHaveBeenCalledWith([]);
      expect(disassociateUsersFromCases).toHaveBeenCalled();
      expect(disassociateUsersFromCases.mock.calls[0][0][0]).toMatchObject({
        docketNumber: validMockCase.docketNumber,
        userId: practitionerId,
      });
    });
  });

  describe('Private practitioners', () => {
    const practitionerId = getUniqueId();
    const mockCaseWithIrsAndPrivatePractitioners = new Case(
      {
        ...MOCK_CASE,
        privatePractitioners: [
          {
            barNumber: 'BT007',
            name: 'Billie Jean',
            role: 'privatePractitioner',
            userId: practitionerId,
          },
        ],
      },
      { authorizedUser: mockDocketClerkUser },
    );

    beforeAll(() => {
      getCaseByDocketNumber.mockResolvedValue(
        mockCaseWithIrsAndPrivatePractitioners,
      );
    });

    it('does not call updatePrivatePractitionerOnCase or removePrivatePractitionerOnCase if all private practitioners are unchanged', async () => {
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: mockCaseWithIrsAndPrivatePractitioners,
      });
      expect(associateUsersWithCases).toHaveBeenCalledWith([]);
      expect(disassociateUsersFromCases).toHaveBeenCalledWith([]);
    });

    it('calls updatePrivatePractitionerOnCase on changed entries in privatePractitioners', async () => {
      const updatedPractitioner = {
        barNumber: 'BT007',
        name: 'William Denim', // changed name
        role: 'privatePractitioner',
        userId: practitionerId,
      };
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...mockCaseWithIrsAndPrivatePractitioners,
          privatePractitioners: [updatedPractitioner],
        },
      });

      expect(disassociateUsersFromCases).toHaveBeenCalledWith([]);
      expect(associateUsersWithCases).toHaveBeenCalled();
      expect(associateUsersWithCases.mock.calls[0][0][0]).toMatchObject({
        docketNumber: validMockCase.docketNumber,
        userId: practitionerId,
      });
    });

    it('removes an privatePractitioner from a case with existing privatePractitioners', async () => {
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...mockCaseWithIrsAndPrivatePractitioners,
          privatePractitioners: [],
        },
      });

      expect(associateUsersWithCases).toHaveBeenCalledWith([]);
      expect(disassociateUsersFromCases).toHaveBeenCalled();
      expect(disassociateUsersFromCases.mock.calls[0][0][0]).toMatchObject({
        docketNumber: validMockCase.docketNumber,
        userId: practitionerId,
      });
    });
  });

  describe('user case messages', () => {
    beforeAll(() => {
      const mockMessages = [MOCK_MESSAGE];
      upsertMessages.mockResolvedValue(true);
      getMessagesByDocketNumber.mockResolvedValue(mockMessages);
    });
    it('completes without altering message records if no message updates are necessary', async () => {
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: validMockCase,
      });
      expect(getMessagesByDocketNumber).not.toHaveBeenCalled();
      expect(upsertMessages).toHaveBeenCalledWith([]);
    });

    it('gets messages and throws validation errors if updates are not valid', async () => {
      getMessagesByDocketNumber.mockResolvedValue([
        { isValidMessage: 'Nope!' },
      ]);
      await expect(
        updateCaseAndAssociations({
          authorizedUser: mockDocketClerkUser,
          caseToUpdate: {
            ...validMockCase,
            caseType: CASE_TYPES_MAP.whistleblower, // This will change the docketNumberSuffix
          },
        }),
      ).rejects.toThrow('entity was invalid');
      expect(getMessagesByDocketNumber).toHaveBeenCalled();
      expect(upsertMessages).not.toHaveBeenCalled();
    });

    it('gets messages and persists them if valid', async () => {
      getCaseByDocketNumber.mockResolvedValue({ ...MOCK_CASE });
      getMessagesByDocketNumber.mockResolvedValue([MOCK_MESSAGE]);

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...MOCK_CASE,
          caseType: CASE_TYPES_MAP.whistleblower, // This will change the docketNumberSuffix
        },
      });
      expect(getMessagesByDocketNumberMock).toHaveBeenCalled();
      expect(upsertMessages).toHaveBeenCalled();
    });
  });

  describe('case deadlines', () => {
    const mockDeadline = new CaseDeadline({});
    beforeAll(() => {
      getCaseByDocketNumber.mockResolvedValue(validMockCase);
      getCaseDeadlinesByDocketNumber.mockReturnValue([
        { ...mockDeadline, pk: 'abc|987', sk: 'user-case|123' },
      ]);
    });

    it('should not fetch or persist any case deadline data if associated judge is unchanged', async () => {
      const updatedCase = {
        ...validMockCase,
      };
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: updatedCase,
      });
      expect(getCaseDeadlinesByDocketNumber).not.toHaveBeenCalled();
      expect(upsertCaseDeadlines).toHaveBeenCalledWith([]);
    });

    it('should fetch and persist case deadline data when associated judge has changed', async () => {
      const updatedCase = {
        ...validMockCase,
        associatedJudge: 'Judge Phoebe Judge',
        associatedJudgeId: '5f38a63a-17c9-4c02-b376-8123b0f26d9a',
      };
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: updatedCase,
      });
      expect(getCaseDeadlinesByDocketNumber).toHaveBeenCalled();
      expect(CaseDeadline.validateRawCollection).toHaveBeenCalled();
      expect(upsertCaseDeadlines).toHaveBeenCalledWith([{ some: 'deadline' }]);
    });
  });

  describe('STJ Eligibility', () => {
    let StjIneligibleCase;
    beforeEach(() => {
      StjIneligibleCase = {
        ...validMockCase,
        caseType: CASE_TYPES_MAP.innocentSpouse,
        procedureType: PROCEDURE_TYPES_MAP.regular,
        statistics: [
          {
            determinationDeficiencyAmount: 123,
            determinationTotalPenalties: 456,
            irsDeficiencyAmount: 50000.0,
            irsTotalPenalties: 100.0,
            penalties: [
              {
                name: 'Penalty 1 (IRS)',
                penaltyAmount: 100.0,
                penaltyType: PENALTY_TYPES.IRS_PENALTY_AMOUNT,
              },
            ],
            statisticId: '7452b87f-7ba3-45c7-ae4b-bd1eab37c866',
            year: 2012,
            yearOrPeriod: 'Year',
          },
        ],
      };

      getCaseByDocketNumber.mockResolvedValue(StjIneligibleCase);
    });

    it('should evaluate STJ if caseType has been updated', async () => {
      const stjEligibleCase = {
        ...StjIneligibleCase,
        caseType: CASE_TYPES_MAP.cdp,
      };
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: stjEligibleCase,
      });
      expect(getCaseByDocketNumber).toHaveBeenCalled();
      expect(upsertCases).toHaveBeenCalled();
      const updatedCase = upsertCases.mock.calls[0][0][0];

      expect(updatedCase.isStjEligible).toBe(true);
    });

    it('should evaluate STJ if procedureType has been updated', async () => {
      const stjEligibleCase = {
        ...StjIneligibleCase,
        ProcedureType: PROCEDURE_TYPES_MAP.small,
      };
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: stjEligibleCase,
      });
      expect(getCaseByDocketNumber).toHaveBeenCalled();
      expect(upsertCases).toHaveBeenCalled();
      const updatedCase = upsertCases.mock.calls[0][0][0];

      expect(updatedCase.isStjEligible).toBe(true);
    });

    it('should evaluate STJ if statistics have been updated', async () => {
      const stjEligibleCase = {
        ...StjIneligibleCase,
        caseType: CASE_TYPES_MAP.deficiency,
        statistics: [
          {
            determinationDeficiencyAmount: 123,
            determinationTotalPenalties: 456,
            irsDeficiencyAmount: 40000.0,
            irsTotalPenalties: 100.0,
            penalties: [
              {
                name: 'Penalty 1 (IRS)',
                penaltyAmount: 100.0,
                penaltyType: PENALTY_TYPES.IRS_PENALTY_AMOUNT,
              },
            ],
            statisticId: '7452b87f-7ba3-45c7-ae4b-bd1eab37c866',
            year: 2012,
            yearOrPeriod: 'Year',
          },
        ],
      };

      StjIneligibleCase.caseType = CASE_TYPES_MAP.deficiency;
      getCaseByDocketNumber.mockResolvedValue(StjIneligibleCase);

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: stjEligibleCase,
      });
      expect(getCaseByDocketNumber).toHaveBeenCalled();
      expect(upsertCases).toHaveBeenCalled();
      const updatedCase = upsertCases.mock.calls[0][0][0];

      expect(updatedCase.isStjEligible).toBe(true);
    });

    it('should re-evaluate STJ when only the deficiency statistics change', async () => {
      const oldDeficiencyCase = {
        ...StjIneligibleCase,
        caseType: CASE_TYPES_MAP.deficiency,
        isStjEligible: false,
        statistics: [],
      };
      getCaseByDocketNumber.mockResolvedValue(oldDeficiencyCase);

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...oldDeficiencyCase,
          statistics: [
            {
              ...StjIneligibleCase.statistics[0],
              irsDeficiencyAmount: 40000.0,
            },
          ],
        },
      });

      const updatedCase = upsertCases.mock.calls[0][0][0];
      expect(updatedCase.isStjEligible).toBe(true);
    });

    it('should not re-evaluate STJ when deficiency statistics amounts are unchanged', async () => {
      const oldDeficiencyCase = {
        ...StjIneligibleCase,
        caseType: CASE_TYPES_MAP.deficiency,
        isStjEligible: true,
      };
      getCaseByDocketNumber.mockResolvedValue(oldDeficiencyCase);

      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: {
          ...oldDeficiencyCase,
          statistics: [{ ...StjIneligibleCase.statistics[0], year: 2013 }],
        },
      });

      const updatedCase = upsertCases.mock.calls[0][0][0];
      expect(updatedCase.isStjEligible).toBe(true);
    });

    it('should use provided stj value if no reevaluation is needed', async () => {
      const stjEligibleCase = {
        ...StjIneligibleCase,
        isStjEligible: true,
      };
      await updateCaseAndAssociations({
        authorizedUser: mockDocketClerkUser,
        caseToUpdate: stjEligibleCase,
      });
      expect(getCaseByDocketNumber).toHaveBeenCalled();
      expect(upsertCases).toHaveBeenCalled();
      const updatedCase = upsertCases.mock.calls[0][0][0];

      expect(updatedCase.isStjEligible).toBe(true);
    });
  });
});
