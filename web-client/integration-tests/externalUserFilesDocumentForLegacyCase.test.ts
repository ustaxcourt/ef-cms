import { pgUpdateTable } from '@web-api/persistence/postgres/utils/operation/pgUpdateTable';
import {
  CONTACT_TYPES,
  CONTACT_TYPE_TITLES,
} from '@shared/business/entities/EntityConstants';
import { getOtherFilers } from '@shared/business/entities/cases/Case';
import { performAssociatedExternalUserViewsCaseDetailForOwnedCase } from './journey/associatedExternalUserViewsCaseDetailForOwnedCase';
import { performPetitionsClerkAddsPractitionersToCase } from './journey/petitionsClerkAddsPractitionersToCase';
import { performPetitionsClerkAddsRespondentsToCase } from './journey/petitionsClerkAddsRespondentsToCase';
import { performPetitionsClerkServesElectronicCaseToIrs } from './journey/petitionsClerkServesElectronicCaseToIrs';
import {
  fakeFile,
  loginAsOperation,
  setupTest,
  uploadPetition,
} from './helpers';
import { performUserTriesToFileAnUnavailableDocumentType } from './journey/userTriesToFileAnUnavailableDocumentType';
import { performExternalUserFilesDocumentForOwnedCase } from './journey/externalUserFilesDocumentForOwnedCase';
import { performDocketClerkAddsPetitionerToCase } from './journey/docketClerkAddsPetitionerToCase';
import { withAppContextDecorator } from '@web-client/withAppContext';
import { confirmPaperServiceModalHelper } from '@web-client/presenter/computeds/confirmPaperServiceModalHelper';
import { runCompute } from '@web-client/presenter/test.cerebral';

describe('an external user files a document for their legacy case', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const createTestOwnedLegacyCase = async (
    overrides: Record<string, unknown> = {},
    ownerEmail = 'petitioner2@example.com',
  ): Promise<void> => {
    const { docketNumber } = await uploadPetition(
      cerebralTest,
      overrides,
      ownerEmail,
    );
    cerebralTest.docketNumber = docketNumber;

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

    await pgUpdateTable({
      table: 'dwDocketEntry',
      values: { isLegacy: true },
      where: qb => qb.where('docketNumber', '=', docketNumber),
    });
  };

  it('petitioner files a document for a test-owned legacy case', async () => {
    await createTestOwnedLegacyCase();
    await loginAsOperation(cerebralTest, 'petitioner2@example.com');
    await performAssociatedExternalUserViewsCaseDetailForOwnedCase(
      cerebralTest,
    );
    await performExternalUserFilesDocumentForOwnedCase(cerebralTest, fakeFile);
    await performUserTriesToFileAnUnavailableDocumentType(cerebralTest);
    expect(
      cerebralTest
        .getState('caseDetail.docketEntries')
        .some(entry => entry.eventCode === 'CIVP'),
    ).toBe(true);
  });

  it('private practitioner files a document for a test-owned legacy case', async () => {
    await createTestOwnedLegacyCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkAddsPractitionersToCase(cerebralTest, true);
    await loginAsOperation(cerebralTest, 'privatePractitioner@example.com');
    await performAssociatedExternalUserViewsCaseDetailForOwnedCase(
      cerebralTest,
    );
    await performExternalUserFilesDocumentForOwnedCase(cerebralTest, fakeFile);
    await performUserTriesToFileAnUnavailableDocumentType(cerebralTest);
    expect(
      cerebralTest
        .getState('caseDetail.docketEntries')
        .some(entry => entry.eventCode === 'CIVP'),
    ).toBe(true);
  });

  it('IRS practitioner files a document for a test-owned legacy case', async () => {
    await createTestOwnedLegacyCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkAddsRespondentsToCase(cerebralTest);
    await loginAsOperation(cerebralTest, 'irspractitioner@example.com');
    await performAssociatedExternalUserViewsCaseDetailForOwnedCase(
      cerebralTest,
    );
    await performExternalUserFilesDocumentForOwnedCase(cerebralTest, fakeFile);
    await performUserTriesToFileAnUnavailableDocumentType(cerebralTest);
    expect(
      cerebralTest
        .getState('caseDetail.docketEntries')
        .some(entry => entry.eventCode === 'CIVP'),
    ).toBe(true);
  });

  it('requests paper service for another filer when docket clerk completes QC', async () => {
    await createTestOwnedLegacyCase();

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await performDocketClerkAddsPetitionerToCase(cerebralTest, {
      contactType: CONTACT_TYPES.participant,
      name: 'Test Participant',
    });

    await loginAsOperation(cerebralTest, 'petitioner2@example.com');
    await performExternalUserFilesDocumentForOwnedCase(cerebralTest, fakeFile);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', {
      docketNumber: cerebralTest.docketNumber,
    });

    const docketEntries = cerebralTest.getState('caseDetail.docketEntries');
    const docketEntryToQc = docketEntries[docketEntries.length - 1];
    if (!docketEntryToQc) {
      throw new Error('Expected the external filing to create a docket entry.');
    }

    const otherFilers = getOtherFilers(cerebralTest.getState('caseDetail'));
    const otherFilerParty = otherFilers[0];
    if (!otherFilerParty) {
      throw new Error(
        'Expected a secondary petitioner requiring paper service.',
      );
    }

    const otherFiler = {
      name: otherFilerParty.name,
      formattedContactType: CONTACT_TYPE_TITLES[otherFilerParty.contactType],
      docketNumber: cerebralTest.docketNumber,
    };

    await cerebralTest.runSequence('gotoDocketEntryQcSequence', {
      docketEntryId: docketEntryToQc.docketEntryId,
      docketNumber: cerebralTest.docketNumber,
    });

    await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
      key: 'additionalInfo',
      value: 'Some additional information',
    });

    await cerebralTest.runSequence('completeDocketEntryQCSequence');

    const showModal = cerebralTest.getState('modal.showModal');
    const modalHelper = runCompute(
      withAppContextDecorator(confirmPaperServiceModalHelper),
      { state: cerebralTest.getState() },
    );

    expect(showModal).toEqual('PaperServiceConfirmModal');
    expect(modalHelper.contactsNeedingPaperService?.[0]).toEqual(otherFiler);
    expect(
      cerebralTest
        .getState('caseDetail.docketEntries')
        .some(entry => entry.eventCode === 'CIVP'),
    ).toBe(true);
  });
});
