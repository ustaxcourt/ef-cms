import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { presenter } from '../../presenter-mock';
import { runAction } from '@web-client/presenter/test.cerebral';
import { setupFilesForCaseCreationAction } from './setupFilesForCaseCreationAction';

describe('setupFilesForCaseCreationAction', () => {
  const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
  });

  it('should get petition documents from state.form and returns document identifying keys', async () => {
    const file = {};
    const result = await runAction(setupFilesForCaseCreationAction, {
      modules: {
        presenter,
      },
      state: {
        form: {
          applicationForWaiverOfFilingFeeFile: file,
          attachmentToPetitionFile: file,
          corporateDisclosureFile: undefined,
          notAFile: file,
          petitionFile: file,
          primaryDocumentFile: file,
          requestForPlaceOfTrialFile: file,
          stinFile: file,
        },
      },
    });

    expect(result.output.files).toEqual({
      applicationForWaiverOfFilingFee: file,
      attachmentToPetition: file,
      corporateDisclosure: undefined,
      petition: file,
      primary: file,
      requestForPlaceOfTrial: file,
      stin: file,
    });
  });

  it('should include attachment to petition replacements keyed by docket entry id', async () => {
    const file = { name: 'atp-replacement' };
    const otherFile = { name: 'other-atp-replacement' };
    const mirroredFile = { name: 'legacy-mirror' };

    const result = await runAction(setupFilesForCaseCreationAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: 'atp-docket-entry-id',
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
            {
              docketEntryId: 'atp-docket-entry-id-2',
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
          ],
        },
        form: {
          'atp-docket-entry-id': file,
          'atp-docket-entry-id-2': otherFile,
          attachmentToPetitionFile: mirroredFile,
          petitionFile: undefined,
        },
      },
    });

    expect(result.output.files).toMatchObject({
      'atp-docket-entry-id': file,
      'atp-docket-entry-id-2': otherFile,
    });
    expect(result.output.files.attachmentToPetition).toBeUndefined();
  });
});
