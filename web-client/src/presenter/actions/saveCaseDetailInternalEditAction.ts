import { FileUploadProgressType } from '@shared/business/entities/EntityConstants';
import { state } from '@web-client/presenter/app.cerebral';

export const saveCaseDetailInternalEditAction = async ({
  applicationContext,
  get,
  props,
}: ActionProps<{
  fileUploadProgressMap: Record<string, FileUploadProgressType>;
}>) => {
  const { INITIAL_DOCUMENT_TYPES, INITIAL_DOCUMENT_TYPES_FILE_MAP } =
    applicationContext.getConstants();
  const originalCase = get(state.caseDetail);
  const { fileUploadProgressMap } = props;
  const caseToUpdate = get(state.form);

  const keys = Object.keys(INITIAL_DOCUMENT_TYPES);
  const handledUploadKeys = new Set<string>();

  for (const key of keys) {
    const fileKey = INITIAL_DOCUMENT_TYPES_FILE_MAP[key];

    if (fileUploadProgressMap[key]) {
      handledUploadKeys.add(key);

      if (key === 'petition') {
        const oldPetitionDocument = originalCase.docketEntries.find(
          document =>
            document.eventCode === INITIAL_DOCUMENT_TYPES.petition.eventCode,
        );

        if (!oldPetitionDocument) {
          throw new Error(
            `Unable to find existing petition document on case ${caseToUpdate.docketNumber}`,
          );
        }

        await applicationContext
          .getUseCases()
          .uploadDocumentAndMakeSafeInteractor(applicationContext, {
            document: fileUploadProgressMap[key].file,
            key: oldPetitionDocument.documentStorageId,
            onUploadProgress: fileUploadProgressMap[key].uploadProgress,
          });
      } else {
        const newDocumentStorageId = await applicationContext
          .getUseCases()
          .uploadDocumentAndMakeSafeInteractor(applicationContext, {
            document: fileUploadProgressMap[key].file,
            onUploadProgress: fileUploadProgressMap[key].uploadProgress,
          });

        // eslint-disable-next-line prefer-const
        let { documentTitle, documentType } = INITIAL_DOCUMENT_TYPES[key];

        if (
          fileKey === INITIAL_DOCUMENT_TYPES_FILE_MAP.requestForPlaceOfTrial
        ) {
          documentTitle = applicationContext
            .getUtilities()
            .replaceBracketed(documentTitle, caseToUpdate.preferredTrialCity);
        }

        caseToUpdate.docketEntries.push({
          docketEntryId: newDocumentStorageId,
          documentStorageId: newDocumentStorageId,
          documentTitle,
          documentType,
        });
      }
    }
  }

  const atpEventCode = INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode;

  for (const [key, uploadProgress] of Object.entries(fileUploadProgressMap)) {
    if (handledUploadKeys.has(key) || !uploadProgress?.file) {
      continue;
    }

    const existingAtpDocument = originalCase.docketEntries.find(
      document =>
        document.docketEntryId === key && document.eventCode === atpEventCode,
    );

    if (!existingAtpDocument) {
      continue;
    }

    await applicationContext
      .getUseCases()
      .uploadDocumentAndMakeSafeInteractor(applicationContext, {
        document: uploadProgress.file,
        key: existingAtpDocument.documentStorageId,
        onUploadProgress: uploadProgress.uploadProgress,
      });

    // Remove PDF clears the ATP from form.docketEntries before re-upload.
    // Put it back so updateInitialFilingDocuments does not treat the
    // in-place replacement as a deletion.
    const stillOnCaseToUpdate = caseToUpdate.docketEntries.some(
      document => document.docketEntryId === key,
    );
    if (!stillOnCaseToUpdate) {
      caseToUpdate.docketEntries.push(existingAtpDocument);
    }
  }

  await applicationContext
    .getUseCases()
    .saveCaseDetailInternalEditInteractor(applicationContext, {
      caseToUpdate,
    });

  return {
    alertSuccess: {
      message: `Case ${caseToUpdate.docketNumber} updated.`,
    },
    docketNumber: caseToUpdate.docketNumber,
  };
};
