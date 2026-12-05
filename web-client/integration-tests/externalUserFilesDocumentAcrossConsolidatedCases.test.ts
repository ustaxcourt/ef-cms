import { caseDetailHeaderHelper as caseDetailHeaderComputed } from '../src/presenter/computeds/caseDetailHeaderHelper';
import {
  contactPrimaryFromState,
  fakeFile,
  loginAs,
  setupTest,
  uploadPetition,
} from './helpers';
import { docketClerkConsolidatesCases } from './journey/docketClerkConsolidatesCases';
import { docketClerkOpensCaseConsolidateModal } from './journey/docketClerkOpensCaseConsolidateModal';
import { docketClerkSearchesForCaseToConsolidateWith } from './journey/docketClerkSearchesForCaseToConsolidateWith';
import { docketClerkUpdatesCaseStatusToReadyForTrial } from './journey/docketClerkUpdatesCaseStatusToReadyForTrial';
import { externalUserFilesDocumentForOwnedCase } from './journey/externalUserFilesDocumentForOwnedCase';
import { getConsolidatedCasesDetails } from './journey/consolidation/getConsolidatedCasesDetails';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';
import { petitionsClerkAddsPractitionersToCase } from './journey/petitionsClerkAddsPractitionersToCase';
import { petitionsClerkAddsRespondentsToCase } from './journey/petitionsClerkAddsRespondentsToCase';
import { petitionsClerkServesElectronicCaseToIrs } from './journey/petitionsClerkServesElectronicCaseToIrs';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';

const verifyCorrectFileDocumentButton = (
  cerebralTest,
  {
    docketNumber,
    shouldShowFileDocumentButton = false,
    shouldShowFileFirstDocumentButton = false,
    shouldshowRepresentAPartyButton = false,
  }: {
    docketNumber: string | (() => string);
    shouldShowFileDocumentButton?: boolean;
    shouldShowFileFirstDocumentButton?: boolean;
    shouldshowRepresentAPartyButton?: boolean;
  },
) => {
  return it('should verify the correct filing button is displayed', async () => {
    const resolvedDocketNumber =
      typeof docketNumber === 'function' ? docketNumber() : docketNumber;

    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: resolvedDocketNumber,
    });

    const caseDetailHeaderHelper = withAppContextDecorator(
      caseDetailHeaderComputed,
    );

    const {
      showFileDocumentButton,
      showFileFirstDocumentButton,
      showRepresentAPartyButton,
    } = runCompute(caseDetailHeaderHelper, {
      state: cerebralTest.getState(),
    });
    expect(showFileFirstDocumentButton).toBe(shouldShowFileFirstDocumentButton);
    expect(showFileDocumentButton).toBe(shouldShowFileDocumentButton);
    expect(showRepresentAPartyButton).toBe(shouldshowRepresentAPartyButton);
  });
};

const verifyDocketEntryCountsAfterFiling = (
  cerebralTest,
  docketNumbersToUpdate?: () => string[],
) => {
  return it('should verify docket entry counts after filing', async () => {
    const { consolidatedCaseDetailGroup } = cerebralTest;
    const expectedDocketNumbersToUpdate =
      docketNumbersToUpdate?.() ??
      consolidatedCaseDetailGroup.map(aCase => aCase.docketNumber);

    for (const consolidatedCase of consolidatedCaseDetailGroup) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: consolidatedCase.docketNumber,
      });

      const { docketEntries } = cerebralTest.getState('caseDetail');
      expect(docketEntries.length).toEqual(
        consolidatedCase.docketEntries.length +
          Number(
            expectedDocketNumbersToUpdate.includes(
              consolidatedCase.docketNumber,
            ),
          ),
      );
    }
  });
};

const verifyPractitionerAssociationAcrossConsolidatedCaseGroup = (
  cerebralTest,
  {
    expectedAssociation,
    practitionerRole,
  }: { expectedAssociation: boolean; practitionerRole: string },
) => {
  return it(`should verify that ${practitionerRole} is ${
    expectedAssociation ? '' : 'not'
  } associated with all of the cases in the consolidated group`, () => {
    const userId: string = cerebralTest.getState('user.userId');
    const consolidatedCases = cerebralTest.getState(
      'caseDetail.consolidatedCases',
    );
    consolidatedCases.forEach(aCase => {
      const practitioners =
        practitionerRole === 'irsPractitioner'
          ? aCase.irsPractitioners
          : aCase.privatePractitioners;
      const isAssociated = !!practitioners.find(
        practitioner => practitioner.userId === userId,
      );

      expect(isAssociated).toBe(expectedAssociation);
    });
  });
};

describe('External User files a document across a consolidated case group', () => {
  const cerebralTest = setupTest();
  const consolidatedCaseDocketNumbers: string[] = [];
  const trialLocation = `Boise, Idaho, ${getCurrentDateTimeInMillis()}`;
  const petitionOverrides = {
    preferredTrialCity: trialLocation,
    trialLocation,
  };

  const docketNumberAt =
    (index: number): (() => string) =>
    () => {
      const docketNumber = consolidatedCaseDocketNumbers[index];
      if (!docketNumber) {
        throw new Error(`Missing docket number for consolidated case ${index}`);
      }
      return docketNumber;
    };

  const createAndPrepareConsolidatedCase = (caseIndex: number): void => {
    loginAs(cerebralTest, 'petitioner@example.com');
    it(`petitioner creates consolidated case ${caseIndex + 1}`, async () => {
      const { docketNumber } = await uploadPetition(
        cerebralTest,
        petitionOverrides,
      );
      expect(docketNumber).toBeDefined();
      if (!docketNumber) {
        throw new Error('Unable to create a case for consolidation');
      }

      cerebralTest.docketNumber = docketNumber;
      consolidatedCaseDocketNumbers[caseIndex] = docketNumber;
      if (caseIndex === 0) {
        cerebralTest.leadDocketNumber = docketNumber;
      }
    });

    loginAs(cerebralTest, 'petitionsclerk@example.com');
    petitionsClerkServesElectronicCaseToIrs(cerebralTest);
    if (caseIndex === 0) {
      petitionsClerkAddsPractitionersToCase(cerebralTest, true);
    }
    petitionsClerkAddsRespondentsToCase(cerebralTest);

    loginAs(cerebralTest, 'docketclerk@example.com');
    docketClerkUpdatesCaseStatusToReadyForTrial(cerebralTest);
    if (caseIndex > 0) {
      docketClerkOpensCaseConsolidateModal(cerebralTest);
      docketClerkSearchesForCaseToConsolidateWith(cerebralTest);
      docketClerkConsolidatesCases(cerebralTest, caseIndex + 1);
    }
  };

  for (let caseIndex = 0; caseIndex < 4; caseIndex++) {
    createAndPrepareConsolidatedCase(caseIndex);
  }

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  describe('irsPractitioner', () => {
    loginAs(cerebralTest, 'irspractitioner@example.com');
    getConsolidatedCasesDetails(cerebralTest, docketNumberAt(1));
    verifyCorrectFileDocumentButton(cerebralTest, {
      docketNumber: docketNumberAt(1),
      shouldShowFileDocumentButton: true,
    });
    externalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      true,
      docketNumberAt(1),
    );
    verifyDocketEntryCountsAfterFiling(cerebralTest);

    getConsolidatedCasesDetails(cerebralTest, docketNumberAt(2));
    verifyCorrectFileDocumentButton(cerebralTest, {
      docketNumber: docketNumberAt(2),
      shouldShowFileDocumentButton: true,
    });
    externalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      false,
      docketNumberAt(2),
    );
    verifyDocketEntryCountsAfterFiling(cerebralTest, () => [
      docketNumberAt(2)(),
    ]);

    loginAs(cerebralTest, 'irspractitioner2@example.com');
    getConsolidatedCasesDetails(cerebralTest, docketNumberAt(3));

    verifyPractitionerAssociationAcrossConsolidatedCaseGroup(cerebralTest, {
      expectedAssociation: false,
      practitionerRole: 'irsPractitioner',
    });

    verifyCorrectFileDocumentButton(cerebralTest, {
      docketNumber: docketNumberAt(3),
      shouldshowRepresentAPartyButton: true,
    });
  });

  describe('privatePractitioner', () => {
    loginAs(cerebralTest, 'privatePractitioner@example.com');
    getConsolidatedCasesDetails(cerebralTest, docketNumberAt(0));

    verifyCorrectFileDocumentButton(cerebralTest, {
      docketNumber: docketNumberAt(0),
      shouldShowFileDocumentButton: true,
    });

    externalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      true,
      docketNumberAt(0),
    );

    verifyDocketEntryCountsAfterFiling(cerebralTest);

    getConsolidatedCasesDetails(cerebralTest, docketNumberAt(3));

    loginAs(cerebralTest, 'privatePractitioner2@example.com');
    verifyPractitionerAssociationAcrossConsolidatedCaseGroup(cerebralTest, {
      expectedAssociation: false,
      practitionerRole: 'privatePractitioner',
    });

    verifyCorrectFileDocumentButton(cerebralTest, {
      docketNumber: docketNumberAt(3),
      shouldshowRepresentAPartyButton: true,
    });

    it('practitioner requests access to case', async () => {
      const requestedCaseDocketNumber = docketNumberAt(3)();
      await cerebralTest.runSequence('gotoCaseAssociationRequestSequence', {
        docketNumber: requestedCaseDocketNumber,
      });

      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'documentType',
        value: 'Limited Entry of Appearance',
      });
      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'certificateOfService',
        value: false,
      });
      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'documentTitleTemplate',
        value: 'Limited Entry of Appearance for [Petitioner Names]',
      });
      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'eventCode',
        value: 'LEA',
      });
      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'scenario',
        value: 'Standard',
      });

      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'primaryDocumentFile',
        value: fakeFile,
      });

      const contactPrimary = contactPrimaryFromState(cerebralTest);
      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: `filersMap.${contactPrimary.contactId}`,
        value: true,
      });

      await cerebralTest.runSequence('validateCaseAssociationRequestSequence');
      expect(cerebralTest.getState('validationErrors')).toEqual({});

      await cerebralTest.runSequence('reviewCaseAssociationRequestSequence');

      expect(cerebralTest.getState('validationErrors')).toEqual({});

      await cerebralTest.runSequence('submitCaseAssociationRequestSequence');

      const createdDocketEntry = cerebralTest
        .getState('caseDetail.docketEntries')
        .find(entry => entry.eventCode === 'LEA');

      expect(createdDocketEntry.filedBy).toEqual('Lilah Gilbert');
    });

    it('practitioner verifies association only with one case in the consolidated group', () => {
      const userId: string = cerebralTest.getState('user.userId');
      const consolidatedCases = cerebralTest.getState(
        'caseDetail.consolidatedCases',
      );
      const requestedCaseDocketNumber = docketNumberAt(3)();

      consolidatedCases.forEach(aCase => {
        let expectedAssociation = false;
        if (aCase.docketNumber === requestedCaseDocketNumber) {
          expectedAssociation = true;
        }

        const practitioners = aCase.privatePractitioners;
        const isAssociated = !!practitioners.find(
          practitioner => practitioner.userId === userId,
        );

        expect(isAssociated).toBe(expectedAssociation);
      });
    });
  });

  describe('petitioner', () => {
    loginAs(cerebralTest, 'petitioner@example.com');
    getConsolidatedCasesDetails(cerebralTest, docketNumberAt(1));

    externalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      true,
      docketNumberAt(1),
    );

    verifyDocketEntryCountsAfterFiling(cerebralTest);
  });
});
