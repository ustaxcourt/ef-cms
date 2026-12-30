import { CASE_STATUS_TYPES } from '../../../../shared/src/business/entities/EntityConstants';
import { MOCK_CASE } from '../../../../shared/src/test/mockCase';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { presenter } from '../presenter-mock';
import { runAction } from '@web-client/presenter/test.cerebral';
import { saveCaseDetailInternalEditAction } from './saveCaseDetailInternalEditAction';

describe('saveCaseDetailInternalEditAction', () => {
  const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
  const mockUploadedKey = applicationContext.getUniqueId();
  const uploadProgressInfo = {
    file: {},
    uploadProgress: jest.fn(),
  };
  const mockDocketEntry = {
    docketEntryId: '123',
    documentStorageId: '456',
  };

  beforeAll(() => {
    applicationContext
      .getUseCases()
      .uploadDocumentAndMakeSafeInteractor.mockImplementation(
        (_applicationContext, { key }) => {
          if (key) {
            return key;
          } else {
            return mockUploadedKey; //generated document id from upload
          }
        },
      );

    presenter.providers.applicationContext = applicationContext;
  });

  it('should replace a petition document file', async () => {
    const caseDetail = {
      ...MOCK_CASE,
      createdAt: '2019-03-01T21:40:46.415Z',
      status: CASE_STATUS_TYPES.new,
    };
    applicationContext
      .getUseCases()
      .saveCaseDetailInternalEditInteractor.mockReturnValue(caseDetail);

    await runAction(saveCaseDetailInternalEditAction, {
      modules: {
        presenter,
      },
      props: {
        fileUploadProgressMap: {
          petition: uploadProgressInfo,
        },
      },
      state: {
        caseDetail: {
          ...caseDetail,
          docketEntries: [
            {
              ...mockDocketEntry,
              eventCode: INITIAL_DOCUMENT_TYPES.petition.eventCode,
            },
          ],
        },
        form: caseDetail,
      },
    });

    expect(
      applicationContext.getUseCases().uploadDocumentAndMakeSafeInteractor.mock
        .calls[0][1].key,
    ).toEqual(mockDocketEntry.documentStorageId);
  });

  it('should replace an existing attachment to petition file keyed by docket entry id', async () => {
    const atpDocketEntryId = 'atp-docket-entry-id';
    const atpDocumentStorageId = 'atp-document-storage-id';
    const caseDetail = {
      ...MOCK_CASE,
      createdAt: '2019-03-01T21:40:46.415Z',
      status: CASE_STATUS_TYPES.new,
    };
    applicationContext
      .getUseCases()
      .saveCaseDetailInternalEditInteractor.mockReturnValue(caseDetail);

    await runAction(saveCaseDetailInternalEditAction, {
      modules: {
        presenter,
      },
      props: {
        fileUploadProgressMap: {
          [atpDocketEntryId]: uploadProgressInfo,
        },
      },
      state: {
        caseDetail: {
          ...caseDetail,
          docketEntries: [
            {
              docketEntryId: atpDocketEntryId,
              documentStorageId: atpDocumentStorageId,
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
            {
              docketEntryId: 'atp-docket-entry-id-2',
              documentStorageId: 'atp-document-storage-id-2',
              eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
            },
          ],
        },
        form: caseDetail,
      },
    });

    expect(
      applicationContext.getUseCases().uploadDocumentAndMakeSafeInteractor,
    ).toHaveBeenCalledTimes(1);
    expect(
      applicationContext.getUseCases().uploadDocumentAndMakeSafeInteractor.mock
        .calls[0][1],
    ).toMatchObject({
      document: uploadProgressInfo.file,
      key: atpDocumentStorageId,
    });
    expect(
      applicationContext.getUseCases().saveCaseDetailInternalEditInteractor.mock
        .calls[0][1].caseToUpdate.docketEntries,
    ).toEqual(caseDetail.docketEntries);
  });

  it('should keep an ATP on caseToUpdate after remove-and-replace keyed by docket entry id', async () => {
    const atpDocketEntryId = 'atp-docket-entry-id';
    const atpDocument = {
      docketEntryId: atpDocketEntryId,
      documentStorageId: 'atp-document-storage-id',
      documentType: INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
      eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
    };
    const caseDetail = {
      ...MOCK_CASE,
      createdAt: '2019-03-01T21:40:46.415Z',
      docketEntries: [atpDocument],
      status: CASE_STATUS_TYPES.new,
    };
    applicationContext
      .getUseCases()
      .saveCaseDetailInternalEditInteractor.mockReturnValue(caseDetail);

    await runAction(saveCaseDetailInternalEditAction, {
      modules: {
        presenter,
      },
      props: {
        fileUploadProgressMap: {
          [atpDocketEntryId]: uploadProgressInfo,
        },
      },
      state: {
        caseDetail,
        form: {
          ...caseDetail,
          docketEntries: [],
        },
      },
    });

    expect(
      applicationContext.getUseCases().saveCaseDetailInternalEditInteractor.mock
        .calls[0][1].caseToUpdate.docketEntries,
    ).toEqual(expect.arrayContaining([atpDocument]));
  });

  it('should not replace an initial filing document if it is not a petition document file', async () => {
    const caseDetail = {
      ...MOCK_CASE,
      createdAt: '2019-03-01T21:40:46.415Z',
      status: CASE_STATUS_TYPES.new,
    };
    applicationContext
      .getUseCases()
      .saveCaseDetailInternalEditInteractor.mockReturnValue(caseDetail);

    await runAction(saveCaseDetailInternalEditAction, {
      modules: {
        presenter,
      },
      props: {
        fileUploadProgressMap: {
          corporateDisclosure: uploadProgressInfo,
        },
      },
      state: {
        caseDetail,
        form: caseDetail,
      },
    });

    const uploadedDocument = caseDetail.docketEntries.find(
      document =>
        document.documentType ===
        INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
    );
    expect(
      applicationContext.getUseCases().uploadDocumentAndMakeSafeInteractor.mock
        .calls[0][1].key,
    ).toBeUndefined();
    expect(uploadedDocument).toEqual({
      docketEntryId: mockUploadedKey,
      documentStorageId: mockUploadedKey,
      documentTitle: INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentTitle,
      documentType: INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
    });
  });

  it('should upload initial filing documents if they exist on the case', async () => {
    const mockRqtFile = {
      docketEntryId: 'b6b81f4d-1e47-423a-8caf-6d2fdc3d3850',
      documentType: 'Request for Place of Trial',
      eventCode: 'RQT',
      filedBy: 'Test Petitioner',
      userId: '50c62fa0-dd90-4244-b7c7-9cb2302d7688',
    };
    const caseDetail = {
      ...MOCK_CASE,
      docketEntries: [],
      requestForPlaceOfTrialFile: mockRqtFile,
      requestForPlaceOfTrialFileSize: 2,
    };

    applicationContext
      .getUseCases()
      .saveCaseDetailInternalEditInteractor.mockReturnValue(caseDetail);

    await runAction(saveCaseDetailInternalEditAction, {
      modules: {
        presenter,
      },
      props: {
        fileUploadProgressMap: {
          requestForPlaceOfTrial: {
            file: mockRqtFile,
            uploadProgress: jest.fn(),
          },
        },
      },
      state: {
        form: caseDetail,
      },
    });

    expect(
      applicationContext.getUseCases().uploadDocumentAndMakeSafeInteractor,
    ).toHaveBeenCalled();
    expect(
      applicationContext.getUseCases().uploadDocumentAndMakeSafeInteractor.mock
        .calls[0][1].document,
    ).toEqual(mockRqtFile);
    expect(
      applicationContext.getUseCases().saveCaseDetailInternalEditInteractor.mock
        .calls[0][1].caseToUpdate.docketEntries,
    ).toMatchObject(
      expect.arrayContaining([
        {
          docketEntryId: mockUploadedKey,
          documentStorageId: mockUploadedKey,
          documentTitle: `Request for Place of Trial at ${MOCK_CASE.preferredTrialCity}`,
          documentType: 'Request for Place of Trial',
        },
      ]),
    );
  });

  it('should compute the RQT documentTitle based on the preferredTrialCity when an RQT already exists on the case', async () => {
    const mockRqtFile = {
      docketEntryId: 'b6b81f4d-1e47-423a-8caf-6d2fdc3d3850',
      documentType: 'Request for Place of Trial',
      eventCode: 'RQT',
      filedBy: 'Test Petitioner',
      userId: '50c62fa0-dd90-4244-b7c7-9cb2302d7688',
    };
    const caseDetail = {
      ...MOCK_CASE,
      docketEntries: [],
      preferredTrialCity: 'Atlantis',
      requestForPlaceOfTrialFile: mockRqtFile,
      requestForPlaceOfTrialFileSize: 2,
    };

    await runAction(saveCaseDetailInternalEditAction, {
      modules: {
        presenter,
      },
      props: {
        fileUploadProgressMap: {
          requestForPlaceOfTrial: {
            file: mockRqtFile,
            uploadProgress: jest.fn(),
          },
        },
      },
      state: {
        form: caseDetail,
      },
    });

    expect(
      applicationContext.getUtilities().replaceBracketed,
    ).toHaveBeenCalled();
    expect(
      applicationContext.getUseCases().saveCaseDetailInternalEditInteractor.mock
        .calls[0][1].caseToUpdate.docketEntries,
    ).toMatchObject(
      expect.arrayContaining([
        {
          docketEntryId: mockUploadedKey,
          documentStorageId: mockUploadedKey,
          documentTitle: 'Request for Place of Trial at Atlantis',
          documentType: 'Request for Place of Trial',
        },
      ]),
    );
  });
});
