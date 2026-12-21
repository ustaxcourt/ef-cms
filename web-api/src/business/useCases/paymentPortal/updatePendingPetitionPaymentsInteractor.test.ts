import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
jest.mock('@web-api/persistence/postgres/database');
jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import {
  ALLOWLIST_FEATURE_FLAGS,
  CASE_STATUS_TYPES,
  PAYMENT_STATUS,
} from '@shared/business/entities/EntityConstants';
import {
  MOCK_CASE,
  MOCK_ELIGIBLE_CASE_WITH_PRACTITIONERS,
} from '@shared/test/mockCase';
import { updatePendingPetitionPaymentsInteractor } from './updatePendingPetitionPaymentsInteractor';
import { getDbReader } from '@web-api/persistence/postgres/database';
import { getCaseByDocketNumber } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { updateCaseAndAssociations } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';
import { Database } from '@web-api/persistence/postgres/database-schema';
import {
  DummyDriver,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
} from 'kysely';

describe('updatePendingPetitionPaymentsInteractor', () => {
  const getPendingCases = jest.mocked(getDbReader);
  const getCase = jest.mocked(getCaseByDocketNumber);
  const updateCase = jest.mocked(updateCaseAndAssociations);
  const getDetails = jest.mocked(
    applicationContext.getPaymentPortalClient().getTransactionDetails,
  );
  const getFlags = jest.mocked(
    applicationContext.getUseCases().getAllFeatureFlagsInteractor,
  );
  const previousStage = applicationContext.environment.stage;
  const previousHost = applicationContext.environment.paymentPortalHost;
  const previousRds = applicationContext.environment.rds;
  const docketNumber = '101-01';
  const petitionEntry = MOCK_CASE.docketEntries.find(
    entry => entry.eventCode === 'P',
  )!;
  const referenceId = '77d9b6e2-508f-4e36-8fb1-0b2e20557898';

  beforeEach(() => {
    applicationContext.environment.stage = 'local';
    applicationContext.environment.paymentPortalHost = 'http://localhost:8080';
    applicationContext.environment.rds = { pool: { host: 'localhost' } };
    getFlags.mockResolvedValue({
      [ALLOWLIST_FEATURE_FLAGS.ENABLE_PAYMENT_PORTAL_INTEGRATION.key]: true,
    });
    getPendingCases.mockResolvedValue([{ docketNumber }]);
    getCase.mockResolvedValue({
      ...MOCK_CASE,
      ...MOCK_ELIGIBLE_CASE_WITH_PRACTITIONERS,
      docketNumber,
      status: CASE_STATUS_TYPES.generalDocket,
      petitionPaymentStatus: PAYMENT_STATUS.PENDING,
      petitionPaymentTransactionReferenceId: referenceId,
    });
  });

  afterEach(() => {
    applicationContext.environment.stage = previousStage;
    applicationContext.environment.paymentPortalHost = previousHost;
    applicationContext.environment.rds = previousRds;
    jest.clearAllMocks();
  });

  it('does nothing when no pending cases exist', async () => {
    getPendingCases.mockResolvedValue([]);

    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 0, paid: 0, unpaid: 0, skipped: 0 });
    expect(getCase).not.toHaveBeenCalled();
    expect(getDetails).not.toHaveBeenCalled();
    expect(updateCase).not.toHaveBeenCalled();
  });

  it('queries only docket numbers for cases with pending petition payments', async () => {
    getPendingCases.mockResolvedValue([]);
    await updatePendingPetitionPaymentsInteractor(applicationContext);

    const executeQuery = jest.fn().mockResolvedValue({ rows: [] });
    const driver = new DummyDriver();
    jest.spyOn(driver, 'acquireConnection').mockResolvedValue({
      executeQuery,
      streamQuery: jest.fn(),
    });
    const reader = new Kysely<Database>({
      dialect: {
        createAdapter: () => new PostgresAdapter(),
        createDriver: () => driver,
        createIntrospector: db => new PostgresIntrospector(db),
        createQueryCompiler: () => new PostgresQueryCompiler(),
      },
    });

    await getPendingCases.mock.calls[0][0](reader);
    expect(executeQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: 'select "docketNumber" from "dwCase" where "petitionPaymentStatus" = $1 and "petitionPaymentTransactionReferenceId" is not null',
        parameters: [PAYMENT_STATUS.PENDING],
      }),
    );
    await reader.destroy();
  });

  it('marks a successful payment paid using the latest processed timestamp and creates a docket entry', async () => {
    getDetails.mockResolvedValue({
      paymentStatus: 'success',
      transactions: [
        {
          transactionStatus: 'processed',
          updatedTimestamp: '2026-03-01T10:00:00.000Z',
        },
        {
          transactionStatus: 'processed',
          updatedTimestamp: '2026-03-03T10:00:00.000Z',
        },
        {
          transactionStatus: 'failed',
          updatedTimestamp: '2026-03-05T10:00:00.000Z',
        },
      ],
    });

    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 0, paid: 1, unpaid: 0, skipped: 0 });

    expect(getDetails).toHaveBeenCalledWith(applicationContext, {
      transactionReferenceId: referenceId,
    });
    const updatedCase = updateCase.mock.calls[0][0].caseToUpdate;
    expect(updatedCase).toMatchObject({
      petitionPaymentStatus: PAYMENT_STATUS.PAID,
      petitionPaymentMethod: 'Pay.gov',
      petitionPaymentDate: '2026-03-03T10:00:00.000Z',
      orderForFilingFee: false,
    });
    expect(updatedCase.docketEntries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          documentTitle: 'Filing Fee Paid',
          filedByRole: petitionEntry.filedByRole,
          userId: petitionEntry.userId,
          filingDate: '2026-03-03T10:00:00.000Z',
        }),
      ]),
    );
    expect(() => updatedCase.validate()).not.toThrow();
    expect(applicationContext.logger.info).toHaveBeenCalledWith(
      'Updated pending petition payments',
      {
        counts: { failed: 0, paid: 1, skipped: 0, unpaid: 0 },
        notUpdatedCases: [],
        updatedCases: [
          { docketNumber: updatedCase.docketNumber, outcome: 'paid' },
        ],
      },
    );
  });

  it('marks a failed ACH payment as not paid', async () => {
    getDetails.mockResolvedValue({
      paymentStatus: 'failed',
      transactions: [
        {
          transactionStatus: 'failed',
          paymentMethod: 'ACH',
          updatedTimestamp: '2026-03-03T10:00:00.000Z',
        },
      ],
    });
    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 0, paid: 0, unpaid: 1, skipped: 0 });
    const updatedCase = updateCase.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.petitionPaymentStatus).toBe(PAYMENT_STATUS.UNPAID);
    expect(updatedCase.orderForFilingFee).toBe(true);
    expect(updatedCase.petitionPaymentDate).toBeUndefined();
    expect(updatedCase.petitionPaymentMethod).toBeUndefined();
    expect(updatedCase.petitionPaymentTransactionReferenceId).toBeUndefined();
    expect(applicationContext.logger.info).toHaveBeenCalledWith(
      'Updated pending petition payments',
      expect.objectContaining({
        updatedCases: [
          { docketNumber: updatedCase.docketNumber, outcome: 'unpaid' },
        ],
      }),
    );
  });

  it.each([
    { paymentStatus: 'pending', transactions: [] },
    {
      paymentStatus: 'failed',
      transactions: [
        {
          transactionStatus: 'failed',
          paymentMethod: 'PayPal',
          updatedTimestamp: '2026-03-03T10:00:00.000Z',
        },
      ],
    },
  ] as const)(
    'leaves pending and non-ACH failed payments unchanged',
    async response => {
      getDetails.mockResolvedValue(response);
      await expect(
        updatePendingPetitionPaymentsInteractor(applicationContext),
      ).resolves.toEqual({ failed: 0, paid: 0, unpaid: 0, skipped: 1 });
      expect(updateCase).not.toHaveBeenCalled();
    },
  );

  it('skips a case whose status changed since the pending-case query', async () => {
    getCase.mockResolvedValue({
      ...MOCK_CASE,
      ...MOCK_ELIGIBLE_CASE_WITH_PRACTITIONERS,
      docketNumber,
      petitionPaymentStatus: PAYMENT_STATUS.WAIVED,
    });
    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 0, paid: 0, unpaid: 0, skipped: 1 });
    expect(getDetails).not.toHaveBeenCalled();
    expect(updateCase).not.toHaveBeenCalled();
  });

  it('counts a successful payment with no timestamped processed transaction as failed', async () => {
    getDetails.mockResolvedValue({
      paymentStatus: 'success',
      transactions: [{ transactionStatus: 'processed' }],
    });
    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 1, paid: 0, unpaid: 0, skipped: 0 });
    expect(updateCase).not.toHaveBeenCalled();
  });

  it('does not add a filing fee entry to an unserved case', async () => {
    getCase.mockResolvedValue({
      ...MOCK_CASE,
      ...MOCK_ELIGIBLE_CASE_WITH_PRACTITIONERS,
      docketNumber,
      status: CASE_STATUS_TYPES.new,
      petitionPaymentStatus: PAYMENT_STATUS.PENDING,
      petitionPaymentTransactionReferenceId: referenceId,
    });
    getDetails.mockResolvedValue({
      paymentStatus: 'success',
      transactions: [
        {
          transactionStatus: 'processed',
          updatedTimestamp: '2026-03-03T10:00:00.000Z',
        },
      ],
    });
    await updatePendingPetitionPaymentsInteractor(applicationContext);
    expect(updateCase.mock.calls[0][0].caseToUpdate.docketEntries).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ documentTitle: 'Filing Fee Paid' }),
      ]),
    );
  });

  it('counts a pending case with no transaction reference as failed', async () => {
    getCase.mockResolvedValue({
      ...MOCK_CASE,
      ...MOCK_ELIGIBLE_CASE_WITH_PRACTITIONERS,
      docketNumber,
      petitionPaymentStatus: PAYMENT_STATUS.PENDING,
      petitionPaymentTransactionReferenceId: undefined,
    });
    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 1, paid: 0, unpaid: 0, skipped: 0 });
    expect(getDetails).not.toHaveBeenCalled();
    expect(updateCase).not.toHaveBeenCalled();
  });

  it('logs a failed case and continues with the remaining cases', async () => {
    getPendingCases.mockResolvedValue([
      { docketNumber },
      { docketNumber: '102-01' },
    ]);
    getDetails
      .mockRejectedValueOnce(new Error('Payment Portal unavailable'))
      .mockResolvedValueOnce({ paymentStatus: 'pending', transactions: [] });
    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 1, paid: 0, unpaid: 0, skipped: 1 });
    expect(applicationContext.logger.error).toHaveBeenCalledWith(
      'Failed to update petition payment',
      expect.objectContaining({ docketNumber }),
    );
    expect(updateCase).not.toHaveBeenCalled();
    expect(applicationContext.logger.info).toHaveBeenCalledWith(
      'Updated pending petition payments',
      expect.objectContaining({
        notUpdatedCases: [
          { docketNumber, outcome: 'failed' },
          { docketNumber: '102-01', outcome: 'skipped' },
        ],
        updatedCases: [],
      }),
    );
  });

  it('processes pending cases in a nonlocal environment', async () => {
    applicationContext.environment.stage = 'test';
    getPendingCases.mockResolvedValue([]);
    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 0, paid: 0, unpaid: 0, skipped: 0 });
    expect(getPendingCases).toHaveBeenCalled();
  });

  it('does nothing when the feature flag is disabled', async () => {
    getFlags.mockResolvedValue({});
    await expect(
      updatePendingPetitionPaymentsInteractor(applicationContext),
    ).resolves.toEqual({ failed: 0, paid: 0, unpaid: 0, skipped: 0 });
    expect(getPendingCases).not.toHaveBeenCalled();
  });
});
