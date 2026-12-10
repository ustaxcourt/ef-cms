import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { getDocumentSelectedForPreviewAction } from './getDocumentSelectedForPreviewAction';
import { presenter } from '../presenter-mock';
import { runAction } from '@web-client/presenter/test.cerebral';

describe('getDocumentSelectedForPreviewAction', () => {
  const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
  const mockPetitionFile = {
    documentType: INITIAL_DOCUMENT_TYPES.petition.documentType,
    name: 'petition',
  };

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
  });

  it('should return props.fileFromBrowserMemory when state.form has an entry equal to documentSelectedForPreview', async () => {
    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      state: {
        currentViewMetadata: {
          documentSelectedForPreview: 'petitionFile',
        },
        form: {
          petitionFile: mockPetitionFile,
        },
      },
    });

    expect(output).toEqual({ fileFromBrowserMemory: mockPetitionFile });
  });

  it('should return props.documentInS3 when state.form does NOT have an entry equal to documentSelectedForPreview', async () => {
    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      state: {
        currentViewMetadata: {
          documentSelectedForPreview: 'petitionFile',
        },
        form: {
          docketEntries: [mockPetitionFile],
        },
      },
    });

    expect(output).toEqual({ documentInS3: mockPetitionFile });
  });

  it('should return props.documentInS3 when a documentId prop matches a docket entry', async () => {
    const mockDocketEntry = {
      docketEntryId: 'abc-123',
      documentTitle: 'Petition',
    };

    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      props: {
        documentId: 'abc-123',
      },
      state: {
        form: {
          docketEntries: [mockDocketEntry],
        },
      },
    });

    expect(output).toEqual({ documentInS3: mockDocketEntry });
  });

  it('should return the replacement file when a documentId matches an initial filing document with a new file', async () => {
    const replacementFile = {
      name: 'petition-replacement',
      size: 100,
    };

    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      props: {
        documentId: 'petition-docket-entry-id',
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: 'petition-docket-entry-id',
              documentType: INITIAL_DOCUMENT_TYPES.petition.documentType,
              eventCode: INITIAL_DOCUMENT_TYPES.petition.eventCode,
            },
          ],
        },
        form: {
          docketEntries: [],
          petitionFile: replacementFile,
        },
      },
    });

    expect(output).toEqual({ fileFromBrowserMemory: replacementFile });
  });

  it('should return the replacement file keyed by docket entry id for an existing attachment to petition', async () => {
    const replacementFile = {
      name: 'atp-replacement',
      size: 100,
    };
    const otherAtpReplacementFile = {
      name: 'other-atp-replacement',
      size: 200,
    };

    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      props: {
        documentId: 'atp-docket-entry-id',
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: 'atp-docket-entry-id',
              documentType:
                INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
            {
              docketEntryId: 'atp-docket-entry-id-2',
              documentType:
                INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
          ],
        },
        form: {
          'atp-docket-entry-id': replacementFile,
          'atp-docket-entry-id-2': otherAtpReplacementFile,
          attachmentToPetitionFile: otherAtpReplacementFile,
          docketEntries: [],
        },
      },
    });

    expect(output).toEqual({ fileFromBrowserMemory: replacementFile });
  });

  it('should return the uploaded file when the selected document is an initial filing document that is not on the case', async () => {
    const replacementFile = {
      name: 'stin-replacement',
      size: 100,
    };

    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [],
        },
        currentViewMetadata: {
          documentSelectedForPreview: INITIAL_DOCUMENT_TYPES.stin.documentType,
        },
        form: {
          docketEntries: [],
          stinFile: replacementFile,
        },
      },
    });

    expect(output).toEqual({ fileFromBrowserMemory: replacementFile });
  });

  it('should return an empty object when no selected preview document exists', async () => {
    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      state: {
        currentViewMetadata: {},
        form: {
          docketEntries: [mockPetitionFile],
        },
      },
    });

    expect(output).toEqual({});
  });

  it('should return props.documentInS3 when documentSelectedForPreview is a matching docketEntryId', async () => {
    const mockDocketEntry = {
      docketEntryId: 'docket-entry-id-1',
      documentTitle: 'Stipulation',
    };

    const { output } = await runAction(getDocumentSelectedForPreviewAction, {
      modules: {
        presenter,
      },
      state: {
        currentViewMetadata: {
          documentSelectedForPreview: 'docket-entry-id-1',
        },
        form: {
          docketEntries: [mockDocketEntry],
        },
      },
    });

    expect(output).toEqual({ documentInS3: mockDocketEntry });
  });
});
