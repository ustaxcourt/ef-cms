import { state } from '@web-client/presenter/app.cerebral';

export const clearStaleMessageModalStateAction = ({
  store,
}: ActionProps): void => {
  store.set(state.validationErrors, {});
  store.set(state.showValidation, false);
  store.unset(state.screenMetadata.showAddDocumentForm);
};
