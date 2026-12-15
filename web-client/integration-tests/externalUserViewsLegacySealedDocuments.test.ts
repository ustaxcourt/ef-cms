import { getDbReader } from '@web-api/persistence/postgres/database';
import { pgUpdateTable } from '@web-api/persistence/postgres/utils/operation/pgUpdateTable';
import { DOCKET_ENTRY_SEALED_TO_TYPES } from '@shared/business/entities/EntityConstants';
import { loginAsOperation, setupTest, uploadPetition } from './helpers';
import { performPetitionsClerkAddsPractitionersToCase } from './journey/petitionsClerkAddsPractitionersToCase';
import { performPetitionsClerkAddsRespondentsToCase } from './journey/petitionsClerkAddsRespondentsToCase';
import { performAssociatedUserViewsCaseDetailForCaseWithLegacySealedDocument } from './journey/associatedUserViewsCaseDetailForCaseWithLegacySealedDocument';
import { performUnassociatedUserViewsCaseDetailForCaseWithLegacySealedDocument } from './journey/unassociatedUserViewsCaseDetailForCaseWithLegacySealedDocument';

describe('External user views legacy sealed documents', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const createLegacySealedTestCase = async (
    ownerEmail = 'petitioner2@example.com',
  ): Promise<void> => {
    const caseDetail = await uploadPetition(cerebralTest, {}, ownerEmail);
    const legacySealedDocketEntry = caseDetail.docketEntries.find(
      entry => entry.eventCode === 'P',
    );

    if (!legacySealedDocketEntry) {
      throw new Error(
        'Expected the generated case to include a petition entry.',
      );
    }

    cerebralTest.docketNumber = caseDetail.docketNumber;
    cerebralTest.docketEntryId = legacySealedDocketEntry.docketEntryId;

    await pgUpdateTable({
      table: 'dwCase',
      values: { isSealed: true },
      where: qb => qb.where('docketNumber', '=', caseDetail.docketNumber),
    });

    const updatedDocketEntries = await pgUpdateTable({
      table: 'dwDocketEntry',
      values: {
        isLegacy: true,
        isLegacySealed: true,
        isSealed: true,
        sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.EXTERNAL,
      },
      where: qb =>
        qb
          .where('docketEntryId', '=', legacySealedDocketEntry.docketEntryId)
          .where('docketNumber', '=', caseDetail.docketNumber),
    });

    expect(updatedDocketEntries.map(entry => entry.docketEntryId)).toEqual([
      legacySealedDocketEntry.docketEntryId,
    ]);

    const storedCase = await getDbReader(reader =>
      reader
        .selectFrom('dwCase')
        .where('docketNumber', '=', caseDetail.docketNumber)
        .select('isSealed')
        .executeTakeFirst(),
    );

    expect(storedCase?.isSealed).toBe(true);

    const storedDocketEntry = await getDbReader(reader =>
      reader
        .selectFrom('dwDocketEntry')
        .where('docketEntryId', '=', legacySealedDocketEntry.docketEntryId)
        .where('docketNumber', '=', caseDetail.docketNumber)
        .select(['isLegacy', 'isLegacySealed', 'isSealed', 'sealedTo'])
        .executeTakeFirst(),
    );

    expect(storedDocketEntry).toMatchObject({
      isLegacy: true,
      isLegacySealed: true,
      isSealed: true,
      sealedTo: DOCKET_ENTRY_SEALED_TO_TYPES.EXTERNAL,
    });
  };

  it('associated petitioner cannot open a test-owned legacy sealed document', async () => {
    await createLegacySealedTestCase();
    await loginAsOperation(cerebralTest, 'petitioner2@example.com');
    await performAssociatedUserViewsCaseDetailForCaseWithLegacySealedDocument(
      cerebralTest,
    );
    expect(cerebralTest.getState('screenMetadata.isAssociated')).toBe(true);
  });

  it('unassociated petitioner cannot open a test-owned legacy sealed document', async () => {
    await createLegacySealedTestCase();
    await loginAsOperation(cerebralTest, 'petitioner3@example.com');
    await performUnassociatedUserViewsCaseDetailForCaseWithLegacySealedDocument(
      cerebralTest,
    );
    expect(cerebralTest.getState('screenMetadata.isAssociated')).toBe(false);
  });

  it('unassociated IRS practitioner cannot open a test-owned legacy sealed document', async () => {
    await createLegacySealedTestCase();
    await loginAsOperation(cerebralTest, 'irspractitioner@example.com');
    await performUnassociatedUserViewsCaseDetailForCaseWithLegacySealedDocument(
      cerebralTest,
    );
    expect(cerebralTest.getState('screenMetadata.isAssociated')).toBe(false);
  });

  it('unassociated private practitioner cannot open a test-owned legacy sealed document', async () => {
    await createLegacySealedTestCase();
    await loginAsOperation(cerebralTest, 'privatePractitioner@example.com');
    await performUnassociatedUserViewsCaseDetailForCaseWithLegacySealedDocument(
      cerebralTest,
    );
    expect(cerebralTest.getState('screenMetadata.isAssociated')).toBe(false);
  });

  it('petitions clerk adds practitioners to a test-owned legacy case', async () => {
    await createLegacySealedTestCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkAddsPractitionersToCase(cerebralTest, true);
    expect(
      cerebralTest.getState('caseDetail.privatePractitioners.length'),
    ).toBe(1);
  });

  it('petitions clerk adds IRS practitioners to a test-owned legacy case', async () => {
    await createLegacySealedTestCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkAddsRespondentsToCase(cerebralTest);
    expect(cerebralTest.getState('caseDetail.irsPractitioners.length')).toBe(2);
  });

  it('associated petitioner cannot open a test-owned legacy sealed document after practitioner additions', async () => {
    await createLegacySealedTestCase();
    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkAddsPractitionersToCase(cerebralTest, true);
    await performPetitionsClerkAddsRespondentsToCase(cerebralTest);
    await loginAsOperation(cerebralTest, 'petitioner2@example.com');
    await performAssociatedUserViewsCaseDetailForCaseWithLegacySealedDocument(
      cerebralTest,
    );
    expect(cerebralTest.getState('screenMetadata.isAssociated')).toBe(true);
  });
});
