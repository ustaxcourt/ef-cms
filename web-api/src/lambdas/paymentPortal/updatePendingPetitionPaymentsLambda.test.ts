jest.mock('../../genericHandler');
jest.mock(
  '@web-api/business/useCases/paymentPortal/updatePendingPetitionPaymentsInteractor',
);
jest.mock('@web-api/persistence/ssm/ssmClientService');
jest.mock('@web-api/utilities/logger/getDawsonLogger', () => ({
  getDawsonLogger: () => ({ error: jest.fn(), info: jest.fn() }),
}));

import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { genericHandler } from '../../genericHandler';
import { getSsmParameter } from '@web-api/persistence/ssm/ssmClientService';
import { handler } from './updatePendingPetitionPaymentsLambda';
import { updatePendingPetitionPaymentsInteractor } from '@web-api/business/useCases/paymentPortal/updatePendingPetitionPaymentsInteractor';

describe('scheduled petition payment updates', () => {
  const event = { source: 'aws.events' };
  const active = jest.mocked(getSsmParameter);
  const update = jest.mocked(updatePendingPetitionPaymentsInteractor);
  const counts = { failed: 0, paid: 1, skipped: 3, unpaid: 2 };
  const originalColor = process.env.CURRENT_COLOR;

  beforeEach(() => {
    jest
      .mocked(genericHandler)
      // Mirrors genericHandler, which turns a thrown error into an error response.
      .mockImplementation(async (_awsEvent, cb) => {
        try {
          return await cb({ applicationContext });
        } catch (error) {
          return { body: (error as Error).message, statusCode: '500' };
        }
      });
    process.env.CURRENT_COLOR = 'blue';
    active.mockResolvedValue('blue');
    update.mockResolvedValue(counts);
  });

  afterEach(() => {
    if (originalColor === undefined) delete process.env.CURRENT_COLOR;
    else process.env.CURRENT_COLOR = originalColor;
    jest.clearAllMocks();
  });

  it('runs through the generic handler', async () => {
    await handler(event);
    expect(genericHandler).toHaveBeenCalledWith(event, expect.any(Function));
  });

  it('updates payments on the active color with the handler application context', async () => {
    await expect(handler(event)).resolves.toEqual(counts);
    expect(update).toHaveBeenCalledWith(applicationContext);
  });

  it('skips the inactive deployment color', async () => {
    active.mockResolvedValue('green');
    await handler(event);
    expect(update).not.toHaveBeenCalled();
  });

  it('fails when the active color is not configured', async () => {
    active.mockResolvedValue(undefined);
    await expect(handler(event)).rejects.toThrow(
      'Deployment color is not configured',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('fails when the lambda color is not configured', async () => {
    delete process.env.CURRENT_COLOR;
    await expect(handler(event)).rejects.toThrow(
      'Deployment color is not configured',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('fails the invocation when the update throws', async () => {
    update.mockRejectedValue(new Error('Payment Portal unavailable'));
    await expect(handler(event)).rejects.toThrow('Payment Portal unavailable');
  });

  it('fails the invocation when any case failed, after all cases ran', async () => {
    update.mockResolvedValue({ ...counts, failed: 2 });
    await expect(handler(event)).rejects.toThrow(
      'Failed to update 2 pending petition payment(s)',
    );
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('fails the invocation when the generic handler returns an error response', async () => {
    jest.mocked(genericHandler).mockResolvedValue({
      body: 'Maintenance mode is enabled',
      headers: {},
      statusCode: 400,
    });
    await expect(handler(event)).rejects.toThrow('Maintenance mode is enabled');
  });
});
