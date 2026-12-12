import { formattedCaseDetail as formattedCaseDetailComputed } from '../../src/presenter/computeds/formattedCaseDetail';
import { getFormattedDocketEntriesForTest } from '../helpers';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../../src/withAppContext';

const formattedCaseDetail = withAppContextDecorator(
  formattedCaseDetailComputed,
);

export const performAssociatedUserViewsCaseDetailForCaseWithLegacySealedDocument =
  async (cerebralTest): Promise<void> => {
    const { formattedDocketEntriesOnDocketRecord } =
      await getFormattedDocketEntriesForTest(cerebralTest);
    const rawLegacySealedDocketEntry = cerebralTest
      .getState('caseDetail.docketEntries')
      .find(entry => entry.docketEntryId === cerebralTest.docketEntryId);

    const legacySealedDocketEntry = formattedDocketEntriesOnDocketRecord.find(
      entry => entry.docketEntryId === cerebralTest.docketEntryId,
    );

    expect(rawLegacySealedDocketEntry?.isLegacySealed).toBe(true);
    expect(legacySealedDocketEntry?.showLinkToDocument).toBeFalsy();

    const formattedCase = runCompute(formattedCaseDetail, {
      state: cerebralTest.getState(),
    });

    expect(formattedCase.petitioners[0]).toMatchObject({
      address1: expect.anything(),
      contactId: expect.anything(),
      name: expect.anything(),
    });
    expect(cerebralTest.getState('screenMetadata.isAssociated')).toBeTruthy();

    await expect(
      cerebralTest.runSequence('openCaseDocumentDownloadUrlSequence', {
        docketEntryId: cerebralTest.docketEntryId,
        docketNumber: cerebralTest.docketNumber,
        isPublic: false,
      }),
    ).rejects.toThrow('Unauthorized to view document at this time.');
  };

export const associatedUserViewsCaseDetailForCaseWithLegacySealedDocument =
  cerebralTest => {
    return it('associated user views case detail for a case with a legacy sealed document', async () => {
      await performAssociatedUserViewsCaseDetailForCaseWithLegacySealedDocument(
        cerebralTest,
      );
    });
  };
