import { PAYMENT_FILING_FEE_ORIGIN } from '@shared/business/entities/EntityConstants';
import { baseState } from '@web-client/presenter/state';
import { presenter } from '@web-client/presenter/presenter-mock';
import { runAction } from '@web-client/presenter/test.cerebral';
import { unsetCasePaymentFilingFeeAction } from '@web-client/presenter/actions/unsetCasePaymentFilingFeeAction';

describe('unsetCasePaymentFilingFeeAction', () => {
  it('should reset caseDetail to an empty case instead of leaving it undefined', async () => {
    const { state } = await runAction(unsetCasePaymentFilingFeeAction, {
      modules: { presenter },
      state: {
        caseDetail: { docketNumber: '101-20' },
        paymentFilingFeeOrigin: PAYMENT_FILING_FEE_ORIGIN.DASHBOARD,
      },
    });

    expect(state.caseDetail).toEqual({});
  });

  it('should set caseDetail to a new object instead of the shared baseState.caseDetail', async () => {
    const { state } = await runAction(unsetCasePaymentFilingFeeAction, {
      modules: { presenter },
      state: {
        caseDetail: { docketNumber: '101-20' },
        paymentFilingFeeOrigin: PAYMENT_FILING_FEE_ORIGIN.DASHBOARD,
      },
    });

    expect(state.caseDetail).toEqual(baseState.caseDetail);
    expect(state.caseDetail).not.toBe(baseState.caseDetail);
  });

  it('should clear paymentFilingFeeOrigin from cerebral state', async () => {
    const { state } = await runAction(unsetCasePaymentFilingFeeAction, {
      modules: { presenter },
      state: {
        caseDetail: { docketNumber: '101-20' },
        paymentFilingFeeOrigin: PAYMENT_FILING_FEE_ORIGIN.DASHBOARD,
      },
    });

    expect(state.paymentFilingFeeOrigin).toBeNull();
  });
});
