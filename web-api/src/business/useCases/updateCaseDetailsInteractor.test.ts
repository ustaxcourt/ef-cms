jest.mock(
  '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations',
);
import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/messages/mocks.jest';
import '@web-api/persistence/postgres/workitems/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import { tryGetLocks as tryGetLocksMock } from '@web-api/persistence/postgres/utils/operation/tryGetLocks';
import {
  CASE_STATUS_TYPES,
  MINUTE_ENTRIES_MAP,
  PAYMENT_STATUS,
} from '@shared/business/entities/EntityConstants';
import { MOCK_CASE, MOCK_CASE_DTO } from '@shared/test/mockCase';
import {
  ServiceUnavailableError,
  UnauthorizedError,
} from '@web-api/errors/errors';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { cloneDeep } from 'lodash';
import {
  mockDocketClerkUser,
  mockPetitionerUser,
} from '@shared/test/mockAuthUsers';
import { updateCaseDetailsInteractor } from './updateCaseDetailsInteractor';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { updateCaseAndAssociations as updateCaseAndAssociationsMock } from '@web-api/business/useCaseHelper/caseAssociation/updateCaseAndAssociations';

describe('updateCaseDetailsInteractor', () => {
  let mockCase, generalDocketReadyForTrialCase;

  const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
  const updateCaseAndAssociations = jest
    .mocked(updateCaseAndAssociationsMock)
    .mockImplementation(({ caseToUpdate }) => Promise.resolve(caseToUpdate));
  const tryGetLocks = jest.mocked(tryGetLocksMock);

  beforeEach(() => {
    mockCase = cloneDeep(MOCK_CASE);
    generalDocketReadyForTrialCase = cloneDeep({
      ...MOCK_CASE,
      status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    });

    getCaseByDocketNumber.mockResolvedValue(mockCase);
  });

  it('should throw an error when the user is unauthorized to update a case', async () => {
    await expect(
      updateCaseDetailsInteractor(
        applicationContext,
        {
          caseDetails: {},
          docketNumber: mockCase.docketNumber,
        },
        mockPetitionerUser,
      ),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('should ignore invalid caseType values and not throw', async () => {
    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          caseType: 'InvalidCaseType' as any,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    expect(updateCaseAndAssociations).toHaveBeenCalled();
  });

  it('should set irsNoticeDate when the updated case has a verified IRS notice', async () => {
    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          hasVerifiedIrsNotice: true,
          irsNoticeDate: '2020-08-28T01:49:58.117Z',
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.hasVerifiedIrsNotice).toBe(true);
    expect(updatedCase.irsNoticeDate).toBe('2020-08-28T01:49:58.117Z');
  });

  it('should set irsNoticeDate to undefined when the updated case does not have a verified IRS notice', async () => {
    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          hasVerifiedIrsNotice: false,
          irsNoticeDate: '2020-08-28T01:49:58.117Z',
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.hasVerifiedIrsNotice).toBe(false);
    expect(updatedCase.irsNoticeDate).toBe(undefined);
  });

  it('should call updateCase with the updated case payment information (when unpaid) and return the updated case', async () => {
    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    expect(updateCaseAndAssociations).toHaveBeenCalled();
    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.petitionPaymentWaivedDate).toBe(null);
    expect(updatedCase.petitionPaymentMethod).toBe(null);
    expect(updatedCase.petitionPaymentDate).toBe(null);
    expect(updatedCase.petitionPaymentStatus).toEqual(PAYMENT_STATUS.UNPAID);
  });

  it('should call updateCase with the updated case payment information (when paid) and return the updated case', async () => {
    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentDate: '2019-11-30T09:10:11.000Z',
          petitionPaymentMethod: 'check',
          petitionPaymentStatus: PAYMENT_STATUS.PAID,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    expect(updateCaseAndAssociations).toHaveBeenCalled();
    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.petitionPaymentWaivedDate).toBe(null);
    expect(updatedCase.petitionPaymentDate).toEqual('2019-11-30T09:10:11.000Z');
    expect(updatedCase.petitionPaymentMethod).toEqual('check');
    expect(updatedCase.petitionPaymentStatus).toEqual(PAYMENT_STATUS.PAID);
  });

  it('should call updateCase with the updated case payment information (when waived) and return the updated case', async () => {
    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.WAIVED,
          petitionPaymentWaivedDate: '2019-11-30T09:10:11.000Z',
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    expect(updateCaseAndAssociations).toHaveBeenCalled();
    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.petitionPaymentDate).toBe(null);
    expect(updatedCase.petitionPaymentMethod).toBe(null);
    expect(updatedCase.petitionPaymentStatus).toEqual(PAYMENT_STATUS.WAIVED);
    expect(updatedCase.petitionPaymentWaivedDate).toEqual(
      '2019-11-30T09:10:11.000Z',
    );
  });

  it('should create a docket entry when the petition payment status was changed from unpaid to waived', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...mockCase,
      petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.WAIVED,
          petitionPaymentWaivedDate: '2019-11-30T09:10:11.000Z',
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    const waivedDocument = updatedCase.docketEntries.find(
      entry =>
        entry.documentType === MINUTE_ENTRIES_MAP.filingFeeWaived.documentType,
    );

    expect(waivedDocument).toBeTruthy();
  });

  it('should create a docket entry the petition payment status was changed from unpaid to paid', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...MOCK_CASE,
      petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentDate: '2019-11-30T09:10:11.000Z',
          petitionPaymentMethod: 'check',
          petitionPaymentStatus: PAYMENT_STATUS.PAID,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    const paidDocument = updatedCase.docketEntries.find(
      entry =>
        entry.documentType === MINUTE_ENTRIES_MAP.filingFeePaid.documentType,
    );

    expect(paidDocument).toBeTruthy();
  });

  it('should create a docket entry when the petition payment status was changed from pending to waived', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...mockCase,
      petitionPaymentStatus: PAYMENT_STATUS.PENDING,
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.WAIVED,
          petitionPaymentWaivedDate: '2019-11-30T09:10:11.000Z',
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    const waivedDocument = updatedCase.docketEntries.find(
      entry =>
        entry.documentType === MINUTE_ENTRIES_MAP.filingFeeWaived.documentType,
    );

    expect(waivedDocument).toBeTruthy();
  });

  it('should create a docket entry the petition payment status was changed from pending to paid', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...MOCK_CASE,
      petitionPaymentStatus: PAYMENT_STATUS.PENDING,
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentDate: '2019-11-30T09:10:11.000Z',
          petitionPaymentMethod: 'check',
          petitionPaymentStatus: PAYMENT_STATUS.PAID,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    const paidDocument = updatedCase.docketEntries.find(
      entry =>
        entry.documentType === MINUTE_ENTRIES_MAP.filingFeePaid.documentType,
    );

    expect(paidDocument).toBeTruthy();
  });

  it('should NOT create a docket entry the petition payment status was NOT changed from unpaid', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...MOCK_CASE,
      petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.docketEntries.length).toEqual(
      MOCK_CASE_DTO.docketEntries.length,
    );
  });

  it('clears the pay.gov transaction reference when the petition payment status is changed', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...MOCK_CASE,
      petitionPaymentDate: '2019-11-30T09:10:11.000Z',
      petitionPaymentMethod: 'pay.gov',
      petitionPaymentStatus: PAYMENT_STATUS.PAID,
      petitionPaymentTransactionReferenceId:
        'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.PENDING,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.petitionPaymentStatus).toEqual(PAYMENT_STATUS.PENDING);
    expect(updatedCase.petitionPaymentTransactionReferenceId).toBeNull();
  });

  it('keeps the pay.gov transaction reference when the petition payment status is not changed', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...MOCK_CASE,
      petitionPaymentStatus: PAYMENT_STATUS.PENDING,
      petitionPaymentTransactionReferenceId:
        'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.PENDING,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    const updatedCase = updateCaseAndAssociations.mock.calls[0][0].caseToUpdate;
    expect(updatedCase.petitionPaymentTransactionReferenceId).toEqual(
      'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    );
  });

  it('does not allow fields that do not exist on the editableFields list to be updated on the case', async () => {
    getCaseByDocketNumber.mockResolvedValue({
      ...generalDocketReadyForTrialCase,
    });

    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...generalDocketReadyForTrialCase,
          mailingDate: 'SOME NEW MAILING DATE', // attempting to change a field that does not exist in editableFields
          partyType: 'SOME NEW PARTY TYPE', // attempting to change a field that does not exist in editableFields
          preferredTrialCity: 'Cheyenne, Wyoming',
          status: CASE_STATUS_TYPES.rule155,
        },
        docketNumber: generalDocketReadyForTrialCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.mailingDate,
    ).toEqual(MOCK_CASE.mailingDate); // does not change

    expect(
      updateCaseAndAssociations.mock.calls[0][0].caseToUpdate.partyType,
    ).toEqual(MOCK_CASE.partyType); // does not change
  });

  it('should throw a ServiceUnavailableError if the Case is currently locked', async () => {
    tryGetLocks.mockResolvedValueOnce([
      { successfullyLocked: false, identifier: 'abc' },
    ]);

    await expect(
      updateCaseDetailsInteractor(
        applicationContext,
        {
          caseDetails: {
            ...mockCase,
            petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
          },
          docketNumber: mockCase.docketNumber,
        },
        mockDocketClerkUser,
      ),
    ).rejects.toThrow(ServiceUnavailableError);

    expect(getCaseByDocketNumber).not.toHaveBeenCalled();
  });

  it('should acquire a lock on the case', async () => {
    await updateCaseDetailsInteractor(
      applicationContext,
      {
        caseDetails: {
          ...mockCase,
          petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
        },
        docketNumber: mockCase.docketNumber,
      },
      mockDocketClerkUser,
    );

    expect(tryGetLocks).toHaveBeenCalledWith(
      expect.objectContaining({
        identifiers: [`case|${MOCK_CASE.docketNumber}`],
      }),
    );
  });
});
