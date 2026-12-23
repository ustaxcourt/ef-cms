import { state } from '@web-client/presenter/app.cerebral';

/**
 * Removes the petition document from form.docketEntries and clears form.petitionFile for replacement
 * @param {object} providers the providers object
 * @param {Function} providers.get the cerebral get function
 * @param {object} providers.store the cerebral store object
 */
export const removePetitionFromFormDocumentsAction = ({
  get,
  store,
}: ActionProps): void => {
  const documents = get(state.form.docketEntries);
  const updatedDocuments = documents.filter(
    ({ documentType }) => documentType !== 'Petition',
  );

  store.unset(state.form.petitionFile);
  store.set(state.form.docketEntries, updatedDocuments);
};
