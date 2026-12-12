import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { caseDetailHeaderHelper as caseDetailHeaderComputed } from '../src/presenter/computeds/caseDetailHeaderHelper';
import {
  fakeFile,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
} from './helpers';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';
import { performExternalUserFilesDocumentForOwnedCase } from './journey/externalUserFilesDocumentForOwnedCase';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';

type ConsolidatedCaseSnapshot = {
  docketNumber: string;
  docketEntryCount: number;
};

describe('External User files a document across a consolidated case group', () => {
  const cerebralTest = setupTest();
  const trialLocation = `Boise, Idaho, ${getCurrentDateTimeInMillis()}`;
  const petitionOverrides = {
    preferredTrialCity: trialLocation,
    trialLocation,
  };
  const consolidatedCaseDocketNumbers: string[] = [];

  const loginAsUser = async (email: string): Promise<void> => {
    await cerebralTest.runSequence('signOutSequence');
    await cerebralTest.runSequence('updateAuthenticationFormValueSequence', {
      email,
    });
    await cerebralTest.runSequence('updateAuthenticationFormValueSequence', {
      password: 'Testing1234$',
    });
    await cerebralTest.runSequence('submitLoginSequence');

    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('user.email') === email,
      maxWait: 30000,
    });

    expect(cerebralTest.getState('user.email')).toEqual(email);
  };

  const addIrsPractitioners = async (docketNumber: string): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });

    for (const barNumber of ['RT6789', 'RT0987']) {
      await cerebralTest.runSequence('openAddIrsPractitionerModalSequence');
      await cerebralTest.runSequence('updateFormValueSequence', {
        key: 'respondentSearch',
        value: barNumber,
      });
      await cerebralTest.runSequence('openAddIrsPractitionerModalSequence');
      await cerebralTest.runSequence(
        'associateIrsPractitionerWithCaseSequence',
      );
    }
  };

  const addPrivatePractitioner = async (
    docketNumber: string,
  ): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('openAddPrivatePractitionerModalSequence');
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'practitionerSearch',
      value: 'PT1234',
    });
    await cerebralTest.runSequence('openAddPrivatePractitionerModalSequence');

    const contactId = cerebralTest.getState(
      'caseDetail.petitioners.0.contactId',
    );
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: `representingMap.${contactId}`,
      value: true,
    });
    await cerebralTest.runSequence(
      'associatePrivatePractitionerWithCaseSequence',
    );
  };

  const updateCaseStatusToReadyForTrial = async (
    docketNumber: string,
  ): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('openUpdateCaseModalSequence');
    await cerebralTest.runSequence('updateModalValueSequence', {
      key: 'caseStatus',
      value: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    });
    await cerebralTest.runSequence('submitUpdateCaseModalSequence');
    await refreshElasticsearchIndex();
  };

  const serveCaseToIrs = async (docketNumber: string): Promise<void> => {
    await cerebralTest.runSequence('gotoPetitionQcSequence', { docketNumber });
    await cerebralTest.runSequence('saveSavedCaseForLaterSequence');
    await cerebralTest.runSequence('openConfirmServeToIrsModalSequence');
    await cerebralTest.runSequence('serveCaseToIrsSequence');
    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest.getState('currentPage') === 'WorkQueue' &&
        !cerebralTest.getState('progressIndicator.waitingForResponse'),
      maxWait: 60000,
    });
  };

  const consolidateCaseWithLead = async (
    docketNumber: string,
    leadDocketNumber: string,
  ): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('openCleanModalSequence', {
      showModal: 'AddConsolidatedCaseModal',
    });
    cerebralTest.setState('modal.searchTerm', leadDocketNumber);
    await cerebralTest.runSequence('submitCaseSearchForConsolidationSequence', {
      docketNumber: leadDocketNumber,
    });

    expect(cerebralTest.getState('modal.caseDetail.docketNumber')).toEqual(
      leadDocketNumber,
    );
    cerebralTest.setState('modal.confirmSelection', true);
    await cerebralTest.runSequence('submitAddConsolidatedCaseSequence');
    expect(cerebralTest.getState('caseDetail.consolidatedCases')).toHaveLength(
      2,
    );
  };

  const createAndPrepareConsolidatedCase = async (
    caseIndex: number,
  ): Promise<string> => {
    const { docketNumber } = await uploadPetition(
      cerebralTest,
      petitionOverrides,
      'petitioner1@example.com',
    );
    if (!docketNumber) {
      throw new Error('Unable to create a case for consolidation');
    }

    cerebralTest.docketNumber = docketNumber;
    if (caseIndex === 0) {
      cerebralTest.leadDocketNumber = docketNumber;
    }

    await loginAsUser('petitionsclerk@example.com');
    await serveCaseToIrs(docketNumber);
    if (caseIndex === 0) {
      await addPrivatePractitioner(docketNumber);
    }
    await addIrsPractitioners(docketNumber);

    await loginAsUser('docketclerk@example.com');
    await updateCaseStatusToReadyForTrial(docketNumber);
    if (caseIndex > 0) {
      const { leadDocketNumber } = cerebralTest;
      if (!leadDocketNumber) {
        throw new Error('Unable to find the lead case for consolidation');
      }
      await consolidateCaseWithLead(docketNumber, leadDocketNumber);
    }

    return docketNumber;
  };

  const loadConsolidatedCaseSnapshots = async (
    docketNumber: string,
  ): Promise<ConsolidatedCaseSnapshot[]> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    const consolidatedCases = cerebralTest.getState(
      'caseDetail.consolidatedCases',
    );
    expect(consolidatedCases).toHaveLength(2);

    const snapshots: ConsolidatedCaseSnapshot[] = [];
    for (const consolidatedCase of consolidatedCases) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: consolidatedCase.docketNumber,
      });
      snapshots.push({
        docketNumber: consolidatedCase.docketNumber,
        docketEntryCount: cerebralTest.getState('caseDetail.docketEntries')
          .length,
      });
    }

    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    return snapshots;
  };

  const getDocketEntryCount = (
    snapshots: ConsolidatedCaseSnapshot[],
    docketNumber: string,
  ): number => {
    const snapshot = snapshots.find(
      caseSnapshot => caseSnapshot.docketNumber === docketNumber,
    );
    if (!snapshot) {
      throw new Error('Unable to find the selected consolidated case');
    }
    return snapshot.docketEntryCount;
  };

  const verifyDocketEntryCountsAfterFiling = async (
    snapshots: ConsolidatedCaseSnapshot[],
    docketNumbersToUpdate: string[],
  ): Promise<void> => {
    for (const snapshot of snapshots) {
      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: snapshot.docketNumber,
      });

      expect(cerebralTest.getState('caseDetail.docketEntries').length).toEqual(
        snapshot.docketEntryCount +
          Number(docketNumbersToUpdate.includes(snapshot.docketNumber)),
      );
    }
  };

  const verifyCorrectFileDocumentButton = async (
    docketNumber: string,
    {
      shouldShowFileDocumentButton = false,
      shouldShowFileFirstDocumentButton = false,
      shouldShowRepresentAPartyButton = false,
    }: {
      shouldShowFileDocumentButton?: boolean;
      shouldShowFileFirstDocumentButton?: boolean;
      shouldShowRepresentAPartyButton?: boolean;
    },
  ): Promise<void> => {
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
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
    expect(showRepresentAPartyButton).toBe(shouldShowRepresentAPartyButton);
  };

  const verifyPractitionerAssociation = (
    expectedAssociation: boolean,
    practitionerRole: 'irsPractitioner' | 'privatePractitioner',
  ): void => {
    const userId: string = cerebralTest.getState('user.userId');
    const consolidatedCases = cerebralTest.getState(
      'caseDetail.consolidatedCases',
    );

    for (const consolidatedCase of consolidatedCases) {
      const practitioners =
        practitionerRole === 'irsPractitioner'
          ? consolidatedCase.irsPractitioners
          : consolidatedCase.privatePractitioners;
      const isAssociated = practitioners.some(
        practitioner => practitioner.userId === userId,
      );
      expect(isAssociated).toBe(expectedAssociation);
    }
  };

  beforeEach(async () => {
    cerebralTest.docketNumber = undefined;
    cerebralTest.leadDocketNumber = undefined;
    consolidatedCaseDocketNumbers.length = 0;

    for (let caseIndex = 0; caseIndex < 2; caseIndex++) {
      consolidatedCaseDocketNumbers.push(
        await createAndPrepareConsolidatedCase(caseIndex),
      );
    }
  }, 120000);

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('IRS practitioner files a document across the consolidated case group', async () => {
    await loginAsUser('irspractitioner@example.com');
    const docketNumber = consolidatedCaseDocketNumbers[1];
    const snapshots = await loadConsolidatedCaseSnapshots(docketNumber);
    const docketEntryCountBefore = getDocketEntryCount(snapshots, docketNumber);

    await performExternalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      true,
      docketNumber,
    );

    await verifyDocketEntryCountsAfterFiling(
      snapshots,
      consolidatedCaseDocketNumbers,
    );
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    expect(cerebralTest.getState('caseDetail.docketEntries')).toHaveLength(
      docketEntryCountBefore + 1,
    );
  });

  it('IRS practitioner files a document only on the selected case', async () => {
    await loginAsUser('irspractitioner@example.com');
    const docketNumber = consolidatedCaseDocketNumbers[1];
    const snapshots = await loadConsolidatedCaseSnapshots(docketNumber);
    const docketEntryCountBefore = getDocketEntryCount(snapshots, docketNumber);

    await performExternalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      false,
      docketNumber,
    );

    await verifyDocketEntryCountsAfterFiling(snapshots, [docketNumber]);
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    expect(cerebralTest.getState('caseDetail.docketEntries')).toHaveLength(
      docketEntryCountBefore + 1,
    );
  });

  it('IRS practitioner who is not associated with the case is prompted to represent a party', async () => {
    await loginAsUser('irspractitioner2@example.com');
    const docketNumber = consolidatedCaseDocketNumbers[1];
    await loadConsolidatedCaseSnapshots(docketNumber);

    verifyPractitionerAssociation(false, 'irsPractitioner');
    await verifyCorrectFileDocumentButton(docketNumber, {
      shouldShowRepresentAPartyButton: true,
    });
    expect(cerebralTest.getState('caseDetail.docketNumber')).toEqual(
      docketNumber,
    );
  });

  it('private practitioner files a document across the consolidated case group', async () => {
    await loginAsUser('privatePractitioner@example.com');
    const docketNumber = consolidatedCaseDocketNumbers[0];
    const snapshots = await loadConsolidatedCaseSnapshots(docketNumber);
    const docketEntryCountBefore = getDocketEntryCount(snapshots, docketNumber);

    await verifyCorrectFileDocumentButton(docketNumber, {
      shouldShowFileDocumentButton: true,
    });
    expect(cerebralTest.getState('caseDetail.docketNumber')).toEqual(
      docketNumber,
    );
    await performExternalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      true,
      docketNumber,
    );

    await verifyDocketEntryCountsAfterFiling(
      snapshots,
      consolidatedCaseDocketNumbers,
    );
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    expect(cerebralTest.getState('caseDetail.docketEntries')).toHaveLength(
      docketEntryCountBefore + 1,
    );
  });

  it('private practitioner who is not associated with the case can request association', async () => {
    const requestedCaseDocketNumber = consolidatedCaseDocketNumbers[1];
    await loginAsUser('privatePractitioner@example.com');
    await loadConsolidatedCaseSnapshots(requestedCaseDocketNumber);

    await loginAsUser('privatePractitioner2@example.com');
    verifyPractitionerAssociation(false, 'privatePractitioner');
    await verifyCorrectFileDocumentButton(requestedCaseDocketNumber, {
      shouldShowRepresentAPartyButton: true,
    });
    const requestingPractitionerUserId: string =
      cerebralTest.getState('user.userId');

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

    const contactPrimary = cerebralTest.getState('caseDetail.petitioners.0');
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

    await loginAsUser('privatePractitioner@example.com');
    await loadConsolidatedCaseSnapshots(requestedCaseDocketNumber);
    const consolidatedCases = cerebralTest.getState(
      'caseDetail.consolidatedCases',
    );
    expect(consolidatedCases).toHaveLength(2);
    for (const consolidatedCase of consolidatedCases) {
      const isAssociated = consolidatedCase.privatePractitioners.some(
        practitioner => practitioner.userId === requestingPractitionerUserId,
      );
      expect(isAssociated).toBe(
        consolidatedCase.docketNumber === requestedCaseDocketNumber,
      );
    }
  });

  it('petitioner files a document across the consolidated case group', async () => {
    await loginAsUser('petitioner1@example.com');
    const docketNumber = consolidatedCaseDocketNumbers[1];
    const snapshots = await loadConsolidatedCaseSnapshots(docketNumber);
    const docketEntryCountBefore = getDocketEntryCount(snapshots, docketNumber);

    await performExternalUserFilesDocumentForOwnedCase(
      cerebralTest,
      fakeFile,
      true,
      docketNumber,
    );

    await verifyDocketEntryCountsAfterFiling(
      snapshots,
      consolidatedCaseDocketNumbers,
    );
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    expect(cerebralTest.getState('caseDetail.docketEntries')).toHaveLength(
      docketEntryCountBefore + 1,
    );
  });
});
