import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { getFormValueDocumentAction } from './getFormValueDocumentAction';
import { presenter } from '../presenter-mock';
import { runAction } from '@web-client/presenter/test.cerebral';

const fakeFile = {
  name: 'petition',
  size: 100,
};

describe('getFormValueDocumentAction', () => {
  const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
  });

  it('should return the document type and file as a key/value pair', async () => {
    const result = await runAction(getFormValueDocumentAction, {
      modules: {
        presenter,
      },
      props: {
        documentType: 'petition',
        file: fakeFile,
      },
    });

    expect(result.output).toMatchObject({
      key: 'petition',
      value: fakeFile,
    });
  });

  it('should store an upload for an initial filing document that is not on the case on its initial filing file key', async () => {
    const result = await runAction(getFormValueDocumentAction, {
      modules: {
        presenter,
      },
      props: {
        documentType: INITIAL_DOCUMENT_TYPES.stin.documentType,
        file: fakeFile,
      },
      state: {
        caseDetail: {
          docketEntries: [],
        },
        form: {
          docketEntries: [],
        },
      },
    });

    expect(result.output).toMatchObject({
      documentType: 'stinFile',
      key: 'stinFile',
      value: fakeFile,
    });
  });

  it('should store a docket entry upload on its initial filing file key', async () => {
    const result = await runAction(getFormValueDocumentAction, {
      modules: {
        presenter,
      },
      props: {
        documentType: 'petition-docket-entry-id',
        file: fakeFile,
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: 'petition-docket-entry-id',
              eventCode: INITIAL_DOCUMENT_TYPES.petition.eventCode,
            },
          ],
        },
        form: {
          docketEntries: [],
        },
      },
    });

    expect(result.output).toMatchObject({
      key: 'petitionFile',
      value: fakeFile,
    });
  });

  it('should store an existing attachment to petition upload on its docket entry id', async () => {
    const result = await runAction(getFormValueDocumentAction, {
      modules: {
        presenter,
      },
      props: {
        documentType: 'atp-docket-entry-id',
        file: fakeFile,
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
          docketEntries: [],
        },
      },
    });

    expect(result.output).toMatchObject({
      documentType: 'atp-docket-entry-id',
      key: 'atp-docket-entry-id',
      value: fakeFile,
    });
    expect(result.state.form.attachmentToPetitionFile).toEqual(fakeFile);
    expect(result.state.form.attachmentToPetitionFileSize).toEqual(
      fakeFile.size,
    );
  });
});
