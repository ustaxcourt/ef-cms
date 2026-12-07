jest.mock('@web-api/applicationContext', () => ({
  applicationContext:
    require('@shared/business/test/createTestApplicationContext')
      .applicationContext,
}));
jest.mock(
  '@web-api/business/useCases/paymentPortal/updatePendingPetitionPaymentsInteractor',
);
jest.mock('@web-api/persistence/ssm/ssmClientService');
jest.mock('@web-api/utilities/logger/getDawsonLogger', () => ({
  getDawsonLogger: () => ({ info: jest.fn(), error: jest.fn() }),
}));

import { applicationContext } from '@web-api/applicationContext';
import { updatePendingPetitionPaymentsInteractor } from '@web-api/business/useCases/paymentPortal/updatePendingPetitionPaymentsInteractor';
import { getSsmParameter } from '@web-api/persistence/ssm/ssmClientService';
import { handler } from './updatePendingPetitionPaymentsLambda';

describe('scheduled petition payment updates', () => {
  const active = jest.mocked(getSsmParameter);
  const update = jest.mocked(updatePendingPetitionPaymentsInteractor);
  const originalColor = process.env.CURRENT_COLOR;

  beforeEach(() => {
    process.env.CURRENT_COLOR = 'blue';
    active.mockResolvedValue('blue');
    update.mockResolvedValue({ failed: 0, paid: 1, skipped: 3, unpaid: 2 });
  });

  afterEach(() => {
    if (originalColor === undefined) delete process.env.CURRENT_COLOR;
    else process.env.CURRENT_COLOR = originalColor;
    jest.clearAllMocks();
  });

  it('updates payments on the active color', async () => {
    await handler();
    expect(update).toHaveBeenCalledWith(applicationContext);
  });

  it('skips the inactive deployment color', async () => {
    active.mockResolvedValue('green');
    await handler();
    expect(update).not.toHaveBeenCalled();
  });

  it('fails when the active color is not configured', async () => {
    active.mockResolvedValue(undefined);
    await expect(handler()).rejects.toThrow(
      'Deployment color is not configured',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('fails when the lambda color is not configured', async () => {
    delete process.env.CURRENT_COLOR;
    await expect(handler()).rejects.toThrow(
      'Deployment color is not configured',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('propagates update failures', async () => {
    update.mockRejectedValue(new Error('Payment Portal unavailable'));
    await expect(handler()).rejects.toThrow('Payment Portal unavailable');
  });
});
