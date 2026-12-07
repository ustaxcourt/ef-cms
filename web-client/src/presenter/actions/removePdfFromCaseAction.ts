import { getInitialFilingFileKey } from './getInitialFilingFileKey';
import { state } from '@web-client/presenter/app.cerebral';

/**
 * Removes a document from state.form
 * @param {object} providers the providers object
 * @param {object} providers.applicationContext the application context
 * @param {Function} providers.get the cerebral get function
 * @param {object} providers.store the cerebral store object
 * @returns {object} the updated caseDetail (from state.form) and documentUploadMode
 */
export const removePdfFromCaseAction = ({
  applicationContext,
  get,
  store,
}: ActionProps): {
  caseDetail: Record<string, unknown>;
  documentUploadMode: string;
} => {
  const form = get(state.form);
  const docketEntryId = get(state.docketEntryId);

  if (docketEntryId) {
    const docketEntries = form.docketEntries || [];
    const matchingEntry = docketEntries.find(
      document => document.docketEntryId === docketEntryId,
    );

    if (matchingEntry) {
      const fileKey = getInitialFilingFileKey({
        applicationContext,
        caseDetailDocketEntries: get(state.caseDetail.docketEntries),
        documentType: docketEntryId,
        formDocketEntries: docketEntries,
      });
      const atpFileName =
        applicationContext.getConstants().INITIAL_DOCUMENT_TYPES
          .attachmentToPetition.fileName;
      const isAttachmentToPetition =
        matchingEntry.eventCode ===
        applicationContext.getConstants().INITIAL_DOCUMENT_TYPES
          .attachmentToPetition.eventCode;

      store.set(
        state.form.docketEntries,
        docketEntries.filter(
          document => document.docketEntryId !== docketEntryId,
        ),
      );

      if (fileKey) {
        store.unset(state.form[fileKey]);
      }

      if (isAttachmentToPetition) {
        store.unset(state.form[atpFileName]);
        store.unset(state.form[`${atpFileName}Size`]);
      }
    }
  } else {
    const fileKeyToRemove = get(
      state.currentViewMetadata.documentSelectedForPreview,
    );

    if (fileKeyToRemove && typeof fileKeyToRemove === 'string') {
      const fileKey = getInitialFilingFileKey({
        applicationContext,
        caseDetailDocketEntries: get(state.caseDetail.docketEntries),
        documentType: fileKeyToRemove,
        formDocketEntries: form.docketEntries,
      });

      store.unset(state.form[fileKey]);
    }
  }

  return {
    caseDetail: get(state.form),
    documentUploadMode: 'scan',
  };
};
