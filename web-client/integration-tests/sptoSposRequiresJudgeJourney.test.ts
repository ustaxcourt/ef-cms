import {
  ADVANCED_SEARCH_TABS,
  DOCUMENT_SERVED_MESSAGES,
  SYSTEM_GENERATED_DOCUMENT_TYPES,
} from '@shared/business/entities/EntityConstants';
import {
  fakeFile,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
  waitForCondition,
} from './helpers';
import { formattedCaseDetail } from '../src/presenter/computeds/formattedCaseDetail';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../src/withAppContext';

describe('SPTO/SPOS requires a judge', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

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
        cerebralTest.getState('user.email') === email ||
        Boolean(cerebralTest.getState('alertError')),
      maxWait: 15000,
    });

    if (cerebralTest.getState('user.email') !== email) {
      throw new Error(
        `Unable to log into ${email}: ${JSON.stringify(
          cerebralTest.getState('alertError'),
        )}`,
      );
    }
  };

  const createAndFileStandingPretrialOrder = async (): Promise<{
    docketEntryId: string;
    docketNumber: string;
  }> => {
    const { docketNumber } = await uploadPetition(
      cerebralTest,
      {},
      'petitioner1@example.com',
    );
    if (!docketNumber) {
      throw new Error('Unable to create a case for the SPTO test');
    }
    cerebralTest.docketNumber = docketNumber;

    await loginAsUser('petitionsclerk@example.com');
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

    await loginAsUser('docketclerk@example.com');
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    await cerebralTest.runSequence('gotoUploadCourtIssuedDocumentSequence');
    await cerebralTest.runSequence('uploadCourtIssuedDocumentSequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({
      freeText: 'Enter a description',
      primaryDocumentFile: 'Upload a document',
    });

    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'freeText',
      value: 'Some order content',
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'primaryDocumentFile',
      value: fakeFile,
    });
    await cerebralTest.runSequence('validateUploadCourtIssuedDocumentSequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({});
    await cerebralTest.runSequence('uploadCourtIssuedDocumentSequence');

    const formattedCase = runCompute(
      withAppContextDecorator(formattedCaseDetail),
      { state: cerebralTest.getState() },
    );
    const draftDocument = formattedCase.draftDocuments[0];
    if (!draftDocument?.docketEntryId) {
      throw new Error('Unable to find the uploaded SPTO draft');
    }

    await cerebralTest.runSequence('gotoAddCourtIssuedDocketEntrySequence', {
      docketEntryId: draftDocument.docketEntryId,
      docketNumber,
    });
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'eventCode',
        value: SYSTEM_GENERATED_DOCUMENT_TYPES.standingPretrialOrder.eventCode,
      },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'documentType',
        value:
          SYSTEM_GENERATED_DOCUMENT_TYPES.standingPretrialOrder.documentType,
      },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'scenario',
        value: 'Type B',
      },
    );
    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'documentTitle',
        value:
          SYSTEM_GENERATED_DOCUMENT_TYPES.standingPretrialOrder.documentTitle,
      },
    );
    await cerebralTest.runSequence('submitCourtIssuedDocketEntrySequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({
      judge: 'Select a judge',
    });

    await cerebralTest.runSequence(
      'updateCourtIssuedDocketEntryFormValueSequence',
      {
        key: 'judge',
        value: 'Cohen',
      },
    );
    await cerebralTest.runSequence(
      'fileAndServeCourtIssuedDocumentFromDocketEntrySequence',
    );
    await waitForCondition({
      booleanExpressionCondition: () =>
        !cerebralTest.getState('progressIndicator.waitingForResponse') &&
        cerebralTest.getState('alertSuccess.message') ===
          DOCUMENT_SERVED_MESSAGES.GENERIC &&
        ['CaseDetailInternal', 'PrintPaperService'].includes(
          cerebralTest.getState('currentPage'),
        ),
      maxWait: 30000,
    });

    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });
    const caseAfterFiling = runCompute(
      withAppContextDecorator(formattedCaseDetail),
      { state: cerebralTest.getState() },
    );
    const filedDocument = caseAfterFiling.formattedDocketEntries.find(
      document => document.docketEntryId === draftDocument.docketEntryId,
    );
    if (!filedDocument) {
      throw new Error('Filed SPTO was not present on the case docket record');
    }

    return {
      docketEntryId: draftDocument.docketEntryId,
      docketNumber,
    };
  };

  it('requires a judge when editing an existing SPTO', async () => {
    await loginAsUser('docketclerk@example.com');
    const docketNumber = '102-67';
    await cerebralTest.runSequence('gotoCaseDetailSequence', { docketNumber });

    const { docketEntries } = cerebralTest.getState('caseDetail');
    const spto = docketEntries.find(doc => doc.eventCode === 'SPTO');
    if (!spto) {
      throw new Error(`Seed case ${docketNumber} has no SPTO docket entry`);
    }

    await cerebralTest.runSequence('gotoEditCourtIssuedDocketEntrySequence', {
      docketEntryId: spto.docketEntryId,
      docketNumber,
    });
    expect(cerebralTest.getState('form.judge')).toBeUndefined();

    await cerebralTest.runSequence('submitCourtIssuedDocketEntrySequence');
    expect(cerebralTest.getState('validationErrors')).toEqual({
      judge: 'Select a judge',
    });
  });

  it('requires a judge before filing an SPTO from a draft', async () => {
    const { docketEntryId } = await createAndFileStandingPretrialOrder();

    expect(cerebralTest.getState('caseDetail.docketEntries')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ docketEntryId, eventCode: 'SPTO' }),
      ]),
    );
  }, 120000);

  it('displays the judge name in Standing Pretrial Order search results', async () => {
    const { docketEntryId, docketNumber } =
      await createAndFileStandingPretrialOrder();

    await refreshElasticsearchIndex();
    await cerebralTest.runSequence('gotoAdvancedSearchSequence');
    cerebralTest.setState('advancedSearchTab', ADVANCED_SEARCH_TABS.ORDER);
    cerebralTest.setState('advancedSearchForm', {
      orderSearch: {
        judge: 'Cohen',
      },
    });
    await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

    await waitForCondition({
      booleanExpressionCondition: () =>
        cerebralTest
          .getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`)
          ?.some(
            result =>
              result.docketEntryId === docketEntryId &&
              result.docketNumber === docketNumber &&
              result.eventCode === 'SPTO' &&
              result.judge === 'Cohen',
          ),
      maxWait: 30000,
    });

    expect(
      cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          docketEntryId,
          docketNumber,
          eventCode: 'SPTO',
          judge: 'Cohen',
        }),
      ]),
    );
  }, 120000);
});
