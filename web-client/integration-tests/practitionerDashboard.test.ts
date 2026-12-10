import { FORMATS } from '@shared/business/utilities/DateHandler';
import {
  contactPrimaryFromState,
  fakeFile,
  loginAsOperation,
  setupTest,
} from './helpers';
import { createConsolidatedGroupOperation } from './journey/consolidation/createConsolidatedGroup';

describe('Practitioner Dashboard', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  it('creates a consolidated group and requests access to two member cases', async () => {
    await createConsolidatedGroupOperation(cerebralTest, {}, 2);
    await loginAsOperation(cerebralTest, 'privatePractitioner1@example.com');

    for (let i = 0; i < 2; i++) {
      const docketNumberToAssociateWith =
        cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries[i];

      await cerebralTest.runSequence('gotoCaseDetailSequence', {
        docketNumber: docketNumberToAssociateWith,
      });

      await cerebralTest.runSequence('gotoCaseAssociationRequestSequence', {
        docketNumber: docketNumberToAssociateWith,
      });

      await cerebralTest.runSequence('reviewCaseAssociationRequestSequence');

      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'documentType',
        value: 'Limited Entry of Appearance',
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

      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: 'certificateOfService',
        value: true,
      });

      await cerebralTest.runSequence(
        'formatAndUpdateDateFromDatePickerSequence',
        {
          key: 'certificateOfServiceDate',
          toFormat: FORMATS.ISO,
          value: '12/12/2000',
        },
      );

      const contactPrimary = contactPrimaryFromState(cerebralTest);
      await cerebralTest.runSequence('updateCaseAssociationFormValueSequence', {
        key: `filersMap.${contactPrimary.contactId}`,
        value: true,
      });

      await cerebralTest.runSequence('reviewCaseAssociationRequestSequence');
      await cerebralTest.runSequence('submitCaseAssociationRequestSequence');
    }

    await cerebralTest.runSequence('gotoDashboardSequence');

    const associatedDockets = cerebralTest
      .getState('openCases')
      .flatMap(openCase => [openCase, ...(openCase.consolidatedCases || [])])
      .filter(openCase => openCase.isRequestingUserAssociated)
      .map(openCase => openCase.docketNumber);

    expect(associatedDockets).toEqual(
      expect.arrayContaining(
        cerebralTest.consolidatedCasesThatShouldReceiveDocketEntries.slice(
          0,
          2,
        ),
      ),
    );
  }, 300000);
});
