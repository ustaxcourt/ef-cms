import { state } from '@web-client/presenter/app.cerebral';

/**
 * Clears message modal state that clearModalStateAction does not reset.
 * The modal clears this state only when the user sends or cancels. If the
 * user leaves with the browser back button, the next modal shows it.
 */
export const clearStaleMessageModalStateAction = ({
  store,
}: ActionProps): void => {
  store.set(state.validationErrors, {});
  store.set(state.showValidation, false);
  store.unset(state.screenMetadata.showAddDocumentForm);
};
