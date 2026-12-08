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
  key?: string;
} => {
  const form = get(state.form);
  const docketEntryId = get(state.docketEntryId);
  const caseDetailDocketEntries = get(state.caseDetail.docketEntries) || [];
  let formDocketEntries = form.docketEntries || [];

  const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
  const atpFileName = INITIAL_DOCUMENT_TYPES.attachmentToPetition.fileName;
  const atpEventCode = INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode;

  let isAttachmentToPetition = false;
  let clearedFileKey: string | undefined;

  if (docketEntryId) {
    const matchingEntry = formDocketEntries.find(
      document => document.docketEntryId === docketEntryId,
    );

    if (matchingEntry) {
      isAttachmentToPetition = matchingEntry.eventCode === atpEventCode;
      formDocketEntries = formDocketEntries.filter(
        document => document.docketEntryId !== docketEntryId,
      );
      store.set(state.form.docketEntries, formDocketEntries);
    } else {
      isAttachmentToPetition = [
        ...formDocketEntries,
        ...caseDetailDocketEntries,
      ].some(
        entry =>
          entry.docketEntryId === docketEntryId &&
          entry.eventCode === atpEventCode,
      );
    }
  }

  const documentTypeForRemoval =
    docketEntryId || get(state.currentViewMetadata.documentSelectedForPreview);

  if (documentTypeForRemoval && typeof documentTypeForRemoval === 'string') {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      caseDetailDocketEntries,
      documentType: documentTypeForRemoval,
      formDocketEntries,
    });

    if (fileKey) {
      store.unset(state.form[fileKey]);
      store.unset(state.form[`${fileKey}Size`]);
      clearedFileKey = fileKey;
    }

    if (isAttachmentToPetition) {
      store.unset(state.form[atpFileName]);
      store.unset(state.form[`${atpFileName}Size`]);
    }
  }

  return {
    caseDetail: get(state.form),
    documentUploadMode: 'scan',
    key: clearedFileKey,
  };
};
