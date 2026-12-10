import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { presenter } from '../presenter-mock';
import { removePdfFromCaseAction } from './removePdfFromCaseAction';
import { runAction } from '@web-client/presenter/test.cerebral';

describe('removePdfFromCaseAction', () => {
  const mockDocketEntryId = '9de27a7d-7c6b-434b-803b-7655f82d5e07';

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
  });

  it('should delete the pdf associated with state.docketEntryId when state.docketEntryId is defined', async () => {
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        docketEntryId: mockDocketEntryId,
        form: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
            },
            {
              docketEntryId: '123',
            },
          ],
          docketNumber: '101-19',
        },
      },
    });

    expect(output.caseDetail.docketEntries).toEqual([
      {
        docketEntryId: '123',
      },
    ]);
  });

  it('should clear the initial filing file when the removed docket entry is replaced', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
    const { state } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
              eventCode: INITIAL_DOCUMENT_TYPES.stin.eventCode,
            },
          ],
        },
        docketEntryId: mockDocketEntryId,
        form: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
              eventCode: INITIAL_DOCUMENT_TYPES.stin.eventCode,
            },
          ],
          stinFile: { name: 'replacement' },
          stinFileSize: 2,
        },
      },
    });

    expect(state.form.docketEntries).toEqual([]);
    expect(state.form.stinFile).toBeUndefined();
    expect(state.form.stinFileSize).toBeUndefined();
  });

  it('should clear a re-uploaded initial filing file when docketEntryId is set but the form docket entry was already removed', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
    const { output, state } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
              eventCode:
                INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.eventCode,
            },
          ],
        },
        currentViewMetadata: {
          documentSelectedForPreview: mockDocketEntryId,
        },
        docketEntryId: mockDocketEntryId,
        form: {
          docketEntries: [],
          requestForPlaceOfTrialFile: { name: 'replacement-rqt' },
          requestForPlaceOfTrialFileSize: 3,
        },
      },
    });

    expect(state.form.docketEntries).toEqual([]);
    expect(state.form.requestForPlaceOfTrialFile).toBeUndefined();
    expect(state.form.requestForPlaceOfTrialFileSize).toBeUndefined();
    expect(output.key).toEqual(
      INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.fileName,
    );
  });
  it('should clear a replacement file keyed by docket entry id for an attachment to petition', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
    const { state } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
          ],
        },
        docketEntryId: mockDocketEntryId,
        form: {
          [mockDocketEntryId]: { name: 'atp-replacement' },
          attachmentToPetitionFile: { name: 'atp-replacement' },
          attachmentToPetitionFileSize: 100,
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
          ],
        },
      },
    });

    expect(state.form.docketEntries).toEqual([]);
    expect(state.form[mockDocketEntryId]).toBeUndefined();
    expect(state.form.attachmentToPetitionFile).toBeUndefined();
    expect(state.form.attachmentToPetitionFileSize).toBeUndefined();
  });

  it('should clear the attachmentToPetitionFile mirror when removing a replacement ATP without docketEntryId', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
    const { state } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
          ],
        },
        currentViewMetadata: {
          documentSelectedForPreview: mockDocketEntryId,
        },
        form: {
          [mockDocketEntryId]: { name: 'atp-replacement' },
          [`${mockDocketEntryId}Size`]: 100,
          attachmentToPetitionFile: { name: 'atp-replacement' },
          attachmentToPetitionFileSize: 100,
          docketEntries: [],
        },
      },
    });

    expect(state.form[mockDocketEntryId]).toBeUndefined();
    expect(state.form[`${mockDocketEntryId}Size`]).toBeUndefined();
    expect(state.form.attachmentToPetitionFile).toBeUndefined();
    expect(state.form.attachmentToPetitionFileSize).toBeUndefined();
  });

  it('should return the requestForPlaceOfTrialFile key when removing an RQT so order flags can update', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [],
        },
        currentViewMetadata: {
          documentSelectedForPreview:
            INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.fileName,
        },
        form: {
          docketEntries: [],
          requestForPlaceOfTrialFile: { name: 'rqt' },
          requestForPlaceOfTrialFileSize: 2,
        },
      },
    });

    expect(output.key).toEqual(
      INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.fileName,
    );
  });

  it('should return the corporateDisclosureFile key when removing a CDS so order flags can update', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketEntries: [],
        },
        currentViewMetadata: {
          documentSelectedForPreview:
            INITIAL_DOCUMENT_TYPES.corporateDisclosure.fileName,
        },
        form: {
          corporateDisclosureFile: { name: 'cds' },
          corporateDisclosureFileSize: 2,
          docketEntries: [],
        },
      },
    });

    expect(output.key).toEqual(
      INITIAL_DOCUMENT_TYPES.corporateDisclosure.fileName,
    );
  });

  it('should return case detail docket entries unchanged if requested docketEntryId is not found within', async () => {
    const docketEntries = [
      {
        docketEntryId: mockDocketEntryId,
      },
      {
        docketEntryId: '123',
      },
    ];
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        docketEntryId: 'some-other-id',
        form: {
          docketEntries,
          docketNumber: '101-19',
        },
      },
    });

    expect(output.caseDetail.docketEntries).toEqual(docketEntries);
  });

  it('should delete the pdf from the form when state.currentViewMetadata.documentSelectedForPreview is defined', async () => {
    const { state } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        currentViewMetadata: {
          documentSelectedForPreview: 'applicationForWaiverOfFilingFeeFile',
        },
        form: {
          applicationForWaiverOfFilingFeeFile: {},
          applicationForWaiverOfFilingFeeFileSize: 2,
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
            },
            {
              docketEntryId: '123',
            },
          ],
          docketNumber: '101-19',
        },
      },
    });

    expect(state.form.applicationForWaiverOfFilingFeeFile).toBeUndefined();
  });

  it('should delete the pdf from the form when documentSelectedForPreview is the document type of an initial filing document that is not on the case', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
    const { state } = await runAction(removePdfFromCaseAction, {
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
          stinFile: { name: 'replacement' },
          stinFileSize: 2,
        },
      },
    });

    expect(state.form.stinFile).toBeUndefined();
  });

  it('should handle undefined documentSelectedForPreview gracefully when docketEntryId is not set', async () => {
    const formData = {
      applicationForWaiverOfFilingFeeFile: {},
      applicationForWaiverOfFilingFeeFileSize: 2,
      docketNumber: '101-19',
    };
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        currentViewMetadata: {
          documentSelectedForPreview: undefined,
        },
        form: formData,
      },
    });

    expect(output.caseDetail).toEqual(formData);
    expect(output.documentUploadMode).toBe('scan');
  });

  it('should handle null documentSelectedForPreview gracefully when docketEntryId is not set', async () => {
    const formData = {
      applicationForWaiverOfFilingFeeFile: {},
      applicationForWaiverOfFilingFeeFileSize: 2,
      docketNumber: '101-19',
    };
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        currentViewMetadata: {
          documentSelectedForPreview: null,
        },
        form: formData,
      },
    });

    expect(output.caseDetail).toEqual(formData);
    expect(output.documentUploadMode).toBe('scan');
  });

  it('should return caseDetail from form unchanged if form contains no docket entries', async () => {
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        docketEntryId: mockDocketEntryId,
        form: {
          something: 'else',
        },
      },
    });

    expect(output.caseDetail).toEqual({ something: 'else' });
  });

  it('return the updated case detail', async () => {
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        docketEntryId: mockDocketEntryId,
        form: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
            },
            {
              docketEntryId: '123',
            },
          ],
          docketNumber: '101-19',
        },
      },
    });

    expect(output.caseDetail).toEqual({
      docketEntries: [
        {
          docketEntryId: '123',
        },
      ],
      docketNumber: '101-19',
    });
  });

  it('return the document upload mode', async () => {
    const { output } = await runAction(removePdfFromCaseAction, {
      modules: {
        presenter,
      },
      state: {
        docketEntryId: mockDocketEntryId,
        form: {
          docketEntries: [
            {
              docketEntryId: mockDocketEntryId,
            },
            {
              docketEntryId: '123',
            },
          ],
          docketNumber: '101-19',
        },
      },
    });

    expect(output.documentUploadMode).toBe('scan');
  });
});
