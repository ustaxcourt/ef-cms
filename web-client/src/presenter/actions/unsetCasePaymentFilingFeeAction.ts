import { baseState } from '@web-client/presenter/state';
import { cloneDeep } from 'lodash';
import { state } from '@web-client/presenter/app.cerebral';

export const unsetCasePaymentFilingFeeAction = ({
  store,
}: ActionProps): void => {
  store.set(state.caseDetail, cloneDeep(baseState.caseDetail));
  store.set(state.paymentFilingFeeOrigin, null);
};
