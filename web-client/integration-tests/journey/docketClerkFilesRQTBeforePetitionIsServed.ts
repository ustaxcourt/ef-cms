import { FORMATS } from '@shared/business/utilities/DateHandler';
import { contactPrimaryFromState, waitForCondition } from '../helpers';

export const docketClerkFilesRQTBeforePetitionIsServedOperation = async (
  cerebralTest,
  fakeFile,
): Promise<void> => {
  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  await cerebralTest.runSequence('gotoAddPaperFilingSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  await cerebralTest.runSequence('formatAndUpdateDateFromDatePickerSequence', {
    key: 'receivedAt',
    toFormat: FORMATS.ISO,
    value: '1/1/2018',
  });

  await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
    key: 'primaryDocumentFile',
    value: fakeFile,
  });

  await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
    key: 'primaryDocumentFileSize',
    value: 100,
  });

  await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
    key: 'eventCode',
    value: 'RQT',
  });

  await cerebralTest.runSequence('updateDocketEntryFormValueSequence', {
    key: 'trialLocation',
    value: 'Little Rock, AR',
  });

  const contactPrimary = contactPrimaryFromState(cerebralTest);

  await cerebralTest.runSequence('updateFileDocumentWizardFormValueSequence', {
    key: `filersMap.${contactPrimary.contactId}`,
    value: true,
  });

  await cerebralTest.runSequence('submitPaperFilingSequence', {
    isSavingForLater: true,
  });

  await waitForCondition({
    booleanExpressionCondition: () =>
      cerebralTest.getState('currentPage') === 'CaseDetailInternal',
  });
};

export const docketClerkFilesRQTBeforePetitionIsServed = (
  cerebralTest,
  fakeFile,
) =>
  it('docket clerk files an initial filing type document AFTER a paper petition is added but not served', async () => {
    await docketClerkFilesRQTBeforePetitionIsServedOperation(
      cerebralTest,
      fakeFile,
    );
  });
