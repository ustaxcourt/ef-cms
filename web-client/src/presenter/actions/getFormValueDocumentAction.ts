import { getInitialFilingFileKey } from './getInitialFilingFileKey';
import { state } from '@web-client/presenter/app.cerebral';

/**
 * Gets the document key and value pair based on props
 * @param {object} providers the providers object
 * @param {object} providers.applicationContext the application context
 * @param {Function} providers.get the cerebral get function
 * @param {object} providers.props the cerebral props object containing documentType and file
 * @returns {object} object containing documentType, key, and value
 */
export const getFormValueDocumentAction = ({
  applicationContext,
  get,
  props,
  store,
}: ActionProps): { documentType: string; key: string; value: File } => {
  const { documentType, file } = props;
  const caseDetailDocketEntries = get(state.caseDetail.docketEntries) || [];
  const formDocketEntries = get(state.form.docketEntries) || [];
  const fileKey = getInitialFilingFileKey({
    applicationContext,
    caseDetailDocketEntries,
    documentType,
    formDocketEntries,
  });

  const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();
  const atpEventCode = INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode;
  const atpFileName = INITIAL_DOCUMENT_TYPES.attachmentToPetition.fileName;
  const isExistingAtpReplacement = [
    ...formDocketEntries,
    ...caseDetailDocketEntries,
  ].some(
    entry =>
      entry.docketEntryId === fileKey && entry.eventCode === atpEventCode,
  );

  // Mirror onto attachmentToPetitionFile so legacy readers (e.g. scanHelper)
  // keep working without changing those files. Identity stays on fileKey.
  if (isExistingAtpReplacement && fileKey !== atpFileName) {
    store.set(state.form[atpFileName], file);
    store.set(state.form[`${atpFileName}Size`], file.size);
  }

  return {
    documentType: fileKey,
    key: fileKey,
    value: file,
  };
};
