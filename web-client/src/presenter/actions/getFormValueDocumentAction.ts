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
}: ActionProps): { documentType: string; key: string; value: File } => {
  const { documentType, file } = props;
  const fileKey = getInitialFilingFileKey({
    applicationContext,
    caseDetailDocketEntries: get(state.caseDetail.docketEntries),
    documentType,
    formDocketEntries: get(state.form.docketEntries),
  });

  return {
    documentType: fileKey,
    key: fileKey,
    value: file,
  };
};
