import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import { FORMATS } from '@shared/business/utilities/DateHandler';
import { waitForCondition } from '../helpers';

const IRS_CASE_STATE_WAIT_BUDGET_MS = 90000;

export const petitionsClerkSubmitsCaseToIrsOperation = async (
  cerebralTest,
): Promise<void> => {
  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  await cerebralTest.runSequence('gotoPetitionQcSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  await cerebralTest.runSequence('updateFormValueSequence', {
    key: 'hasVerifiedIrsNotice',
    value: false,
  });

  await cerebralTest.runSequence('formatAndUpdateDateFromDatePickerSequence', {
    key: 'irsNoticeDate',
    toFormat: FORMATS.ISO,
    value: '12/24/2050',
  });

  await cerebralTest.runSequence('saveSavedCaseForLaterSequence');

  expect(cerebralTest.getState('validationErrors')).toEqual({
    irsNoticeDate:
      'The IRS notice date cannot be in the future. Enter a valid date.',
  });

  await cerebralTest.runSequence('formatAndUpdateDateFromDatePickerSequence', {
    key: 'irsNoticeDate',
    toFormat: FORMATS.ISO,
    value: '12/24/2017',
  });

  await cerebralTest.runSequence('saveSavedCaseForLaterSequence');
  expect(cerebralTest.getState('validationErrors')).toEqual({});
  await cerebralTest.runSequence('clearAlertSequence');
  await cerebralTest.runSequence('serveCaseToIrsSequence');

  const waitStartedAt = performance.now();
  await waitForCondition({
    booleanExpressionCondition: () => {
      const alertError = cerebralTest.getState('alertError');
      return (
        Boolean(alertError) ||
        (!cerebralTest.getState('progressIndicator.waitingForResponse') &&
          !cerebralTest.getState('modal.showModal') &&
          (cerebralTest.getState('currentPage') ===
            'PrintPaperPetitionReceipt' ||
            cerebralTest.getState('alertSuccess.message') ===
              'Petition served to IRS.'))
      );
    },
    maxWait: IRS_CASE_STATE_WAIT_BUDGET_MS,
  });
  expect(cerebralTest.getState('alertError')).toBeUndefined();

  cerebralTest.setState('caseDetail', {});
  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  await waitForCondition({
    booleanExpressionCondition: (): boolean => {
      if (cerebralTest.getState('alertError')) {
        return true;
      }

      const caseDetail = cerebralTest.getState('caseDetail');
      const documents = caseDetail.docketEntries;
      return (
        caseDetail.docketNumber === cerebralTest.docketNumber &&
        Array.isArray(documents) &&
        documents.length > 0 &&
        documents.every(
          document =>
            DocketEntry.isMinuteEntry(document) ||
            document.isDraft ||
            DocketEntry.isUnservable(document) ||
            DocketEntry.isServed(document),
        )
      );
    },
    maxWait: Math.max(
      0,
      IRS_CASE_STATE_WAIT_BUDGET_MS - (performance.now() - waitStartedAt),
    ),
  });
  expect(cerebralTest.getState('alertError')).toBeUndefined();

  expect(cerebralTest.getState('caseDetail.irsNoticeDate')).toEqual(
    '2017-12-24T05:00:00.000Z',
  );
  expect(cerebralTest.getState('caseDetail.status')).toEqual(
    CASE_STATUS_TYPES.generalDocket,
  );

  const documents = cerebralTest.getState('caseDetail.docketEntries');
  for (const document of documents) {
    if (DocketEntry.isMinuteEntry(document) || document.isDraft) {
      expect(document.servedAt).toBeUndefined();
    } else if (!DocketEntry.isUnservable(document)) {
      expect(DocketEntry.isServed(document)).toBe(true);
    }
  }
};

export const petitionsClerkSubmitsCaseToIrs = cerebralTest =>
  it('Petitions clerk submits case to IRS', async () => {
    await petitionsClerkSubmitsCaseToIrsOperation(cerebralTest);
  }, 150000);
