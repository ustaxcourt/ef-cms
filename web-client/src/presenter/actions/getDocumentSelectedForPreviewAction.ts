import { getInitialFilingFileKey } from './getInitialFilingFileKey';
import { state } from '@web-client/presenter/app.cerebral';

export const getDocumentSelectedForPreviewAction = ({
  applicationContext,
  get,
  props,
}: ActionProps): {
  documentInS3?: RawDocketEntry;
  fileFromBrowserMemory?: File;
} => {
  const { documentId } = props;
  const { docketEntries = [] } = get(state.form);

  if (documentId) {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      caseDetailDocketEntries: get(state.caseDetail.docketEntries),
      documentType: documentId,
      formDocketEntries: docketEntries,
    });
    const replacementFile = get(state.form[fileKey]);

    if (replacementFile) {
      return { fileFromBrowserMemory: replacementFile };
    }

    const selectedDocument = docketEntries.find(
      docketEntry => docketEntry.docketEntryId === documentId,
    );

    return {
      documentInS3: selectedDocument,
    };
  }

  const { INITIAL_DOCUMENT_TYPES_MAP } = applicationContext.getConstants();
  const documentSelectedForPreview = get(
    state.currentViewMetadata.documentSelectedForPreview,
  );

  if (!documentSelectedForPreview) {
    return {};
  }

  const selectedFileKey = getInitialFilingFileKey({
    applicationContext,
    caseDetailDocketEntries: get(state.caseDetail.docketEntries),
    documentType: documentSelectedForPreview,
    formDocketEntries: docketEntries,
  });
  const file = get(state.form[selectedFileKey]);

  if (file) {
    return { fileFromBrowserMemory: file };
  }

  const documentFromDocketEntryId = docketEntries.find(
    docketEntry => docketEntry.docketEntryId === documentSelectedForPreview,
  );

  if (documentFromDocketEntryId) {
    return {
      documentInS3: documentFromDocketEntryId,
    };
  }

  const documentTypeSelectedForPreview =
    INITIAL_DOCUMENT_TYPES_MAP[documentSelectedForPreview];

  const selectedDocument = docketEntries.find(
    document => document.documentType === documentTypeSelectedForPreview,
  );

  return {
    documentInS3: selectedDocument,
  };
};
