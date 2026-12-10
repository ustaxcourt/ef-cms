import { docketClerkConsolidatesCases } from '../docketClerkConsolidatesCases';
import { docketClerkOpensCaseConsolidateModal } from '../docketClerkOpensCaseConsolidateModal';
import { docketClerkSearchesForCaseToConsolidateWith } from '../docketClerkSearchesForCaseToConsolidateWith';
import { docketClerkUpdatesCaseStatusTo } from '../docketClerkUpdatesCaseStatusTo';
import { docketClerkUpdatesCaseStatusToReadyForTrial } from '../docketClerkUpdatesCaseStatusToReadyForTrial';
import { loginAs, loginAsOperation, uploadPetition } from '../../helpers';
import { petitionsClerkServesElectronicCaseToIrs } from '../petitionsClerkServesElectronicCaseToIrs';
import { performPetitionsClerkServesElectronicCaseToIrs } from '../petitionsClerkServesElectronicCaseToIrs';
import { docketClerkConsolidatesCasesOperation } from '../docketClerkConsolidatesCases';
import { docketClerkOpensCaseConsolidateModalOperation } from '../docketClerkOpensCaseConsolidateModal';
import { docketClerkSearchesForCaseToConsolidateWithOperation } from '../docketClerkSearchesForCaseToConsolidateWith';
import { docketClerkUpdatesCaseStatusToOperation } from '../docketClerkUpdatesCaseStatusTo';
import { docketClerkUpdatesCaseStatusToReadyForTrialOperation } from '../docketClerkUpdatesCaseStatusToReadyForTrial';

type ConsolidatedGroupOverrides = {
  caseStatus?: string;
  caseType?: string;
  contactPrimary?: object;
  contactSecondary?: object;
  partyType?: string;
  preferredTrialCity?: string;
  procedureType?: string;
  corporateDisclosureFileId?: string;
};

export const createConsolidatedGroupOperation = async (
  cerebralTest,
  caseOverrides: ConsolidatedGroupOverrides = {},
  numberOfMemberCases: number = 1,
): Promise<void> => {
  const updateCaseStatus = async (): Promise<void> => {
    if (caseOverrides.caseStatus) {
      await docketClerkUpdatesCaseStatusToOperation(
        cerebralTest,
        caseOverrides.caseStatus,
        'Colvin',
        'dabbad00-18d0-43ec-bafb-654e83405416',
      );
    } else {
      await docketClerkUpdatesCaseStatusToReadyForTrialOperation(cerebralTest);
    }
  };

  cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries = [];
  await loginAsOperation(cerebralTest, 'petitioner@example.com');
  const leadCase = await uploadPetition(cerebralTest, caseOverrides);
  if (!leadCase.docketNumber) {
    throw new Error('Lead petition did not return a docket number');
  }
  cerebralTest.docketNumber = cerebralTest.leadDocketNumber =
    leadCase.docketNumber;
  cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.push(
    leadCase.docketNumber,
  );

  await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
  await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

  await loginAsOperation(cerebralTest, 'docketclerk@example.com');
  await updateCaseStatus();

  for (let index = 1; index <= numberOfMemberCases; index += 1) {
    await loginAsOperation(cerebralTest, 'petitioner1@example.com');
    const memberCase = await uploadPetition(
      cerebralTest,
      caseOverrides,
      'petitioner1@example.com',
    );
    if (!memberCase.docketNumber) {
      throw new Error('Member petition did not return a docket number');
    }
    cerebralTest.docketNumber = memberCase.docketNumber;
    cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.push(
      memberCase.docketNumber,
    );

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await updateCaseStatus();
    await docketClerkOpensCaseConsolidateModalOperation(cerebralTest);
    await docketClerkSearchesForCaseToConsolidateWithOperation(cerebralTest);
    await docketClerkConsolidatesCasesOperation(cerebralTest, index + 1);
  }
};

export const createConsolidatedGroup = (
  cerebralTest,
  caseOverrides: ConsolidatedGroupOverrides = {},
  numberOfMemberCases: number = 1,
) => {
  return describe('Create a consolidated group of cases', () => {
    it('login as a petitioner and create the lead case', async () => {
      cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries = [];
      const { docketNumber } = await uploadPetition(
        cerebralTest,
        caseOverrides,
      );

      expect(docketNumber).toBeDefined();

      cerebralTest.docketNumber = cerebralTest.leadDocketNumber = docketNumber;
      cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.push(
        cerebralTest.docketNumber,
      );
    });

    loginAs(cerebralTest, 'petitionsclerk@example.com');
    petitionsClerkServesElectronicCaseToIrs(cerebralTest);

    loginAs(cerebralTest, 'docketclerk@example.com');

    if (caseOverrides.caseStatus) {
      docketClerkUpdatesCaseStatusTo(
        cerebralTest,
        caseOverrides.caseStatus,
        'Colvin',
        'dabbad00-18d0-43ec-bafb-654e83405416',
      );
    } else {
      docketClerkUpdatesCaseStatusToReadyForTrial(cerebralTest);
    }
    for (let i = 1; i <= numberOfMemberCases; i++) {
      it('login as a petitioner and create a case to consolidate with', async () => {
        const { docketNumber } = await uploadPetition(
          cerebralTest,
          caseOverrides,
          'petitioner1@example.com',
        );

        expect(docketNumber).toBeDefined();

        cerebralTest.docketNumber = docketNumber;
        cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.push(
          cerebralTest.docketNumber,
        );
      });

      loginAs(cerebralTest, 'petitionsclerk@example.com');
      petitionsClerkServesElectronicCaseToIrs(cerebralTest);

      loginAs(cerebralTest, 'docketclerk@example.com');
      if (caseOverrides.caseStatus) {
        docketClerkUpdatesCaseStatusTo(
          cerebralTest,
          caseOverrides.caseStatus,
          'Colvin',
          'dabbad00-18d0-43ec-bafb-654e83405416',
        );
      } else {
        docketClerkUpdatesCaseStatusToReadyForTrial(cerebralTest);
      }
      docketClerkOpensCaseConsolidateModal(cerebralTest);
      docketClerkSearchesForCaseToConsolidateWith(cerebralTest);
      docketClerkConsolidatesCases(cerebralTest, i + 1);
    }
  });
};
