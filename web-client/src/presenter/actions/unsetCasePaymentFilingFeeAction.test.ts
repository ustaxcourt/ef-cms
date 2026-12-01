import { PAYMENT_FILING_FEE_ORIGIN } from '@shared/business/entities/EntityConstants';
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
