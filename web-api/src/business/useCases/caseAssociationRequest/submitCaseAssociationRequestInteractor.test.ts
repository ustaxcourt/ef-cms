import '@web-api/persistence/postgres/cases/mocks.jest';
import '@web-api/persistence/postgres/users/mocks.jest';
import '@web-api/persistence/postgres/utils/mocks.jest';
import {
  PRACTICE_TYPE,
  ROLES,
} from '@shared/business/entities/EntityConstants';
import { MOCK_CASE } from '@shared/test/mockCase';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { getContactPrimary } from '@shared/business/entities/cases/Case';
import { getCaseByDocketNumber as getCaseByDocketNumberMock } from '@web-api/persistence/postgres/cases/getCaseByDocketNumber';
import { getUserById as getUserByIdMock } from '@web-api/persistence/postgres/users/getUserById';
import {
  mockAdcUser,
  mockIrsPractitionerUser,
  mockPrivatePractitionerUser,
} from '@shared/test/mockAuthUsers';
import { submitCaseAssociationRequestInteractor } from './submitCaseAssociationRequestInteractor';

describe('submitCaseAssociationRequest', () => {
  const mockContactId = getContactPrimary(MOCK_CASE).contactId;
  const otherContactId = 'c54ba5a9-b37b-479d-9201-067ec6e335bb';
  const noFilersError =
    'Private practitioner must select at least one petitioner to represent';
  const notFiledError =
    'Private practitioner must file an entry of appearance to be associated with the case';
  const filersNotListedError =
    'Private practitioner must file an entry of appearance that lists every petitioner they choose to represent';

  const getUserById = jest.mocked(getUserByIdMock);
  const getCaseByDocketNumber = getCaseByDocketNumberMock as jest.Mock;
  const { associateIrsPractitionerToCase, associatePrivatePractitionerToCase } =
    applicationContext.getUseCaseHelpers();

  const entryOfAppearance = {
    ...MOCK_CASE.docketEntries[0],
    eventCode: 'EA',
    filers: [mockContactId],
    isStricken: false,
    userId: mockPrivatePractitionerUser.userId,
  };

  const mockCaseWithEntry = (overrides = {}) =>
    getCaseByDocketNumber.mockResolvedValue({
      ...MOCK_CASE,
      docketEntries: [{ ...entryOfAppearance, ...overrides }],
    });

  const submit = (filers: string[] | undefined, user: any) =>
    submitCaseAssociationRequestInteractor(
      applicationContext,
      { docketNumber: MOCK_CASE.docketNumber, filers },
      user,
    );

  beforeEach(() => {
    mockCaseWithEntry();
    getUserById.mockImplementation(
      ({ userId }) => Promise.resolve({ userId }) as any,
    );
  });

  it('should throw an error when not authorized', async () => {
    await expect(submit([], mockAdcUser)).rejects.toThrow('Unauthorized');
  });

  it('should throw an error when the user is not found', async () => {
    getUserById.mockResolvedValue(undefined as any);

    await expect(
      submit([mockContactId], mockPrivatePractitionerUser),
    ).rejects.toThrow('Could not find user');
  });

  it.each([
    ['isSealed', { isSealed: true }],
    ['sealedDate', { sealedDate: '2020-01-01T00:00:00.000Z' }],
  ])(
    'should throw an error when the case is sealed (%s)',
    async (_field, sealedProps) => {
      getCaseByDocketNumber.mockResolvedValue({
        ...MOCK_CASE,
        docketEntries: [entryOfAppearance],
        ...sealedProps,
      });

      await expect(
        submit([mockContactId], mockPrivatePractitionerUser),
      ).rejects.toThrow('Cannot self associate with a sealed case');
      expect(associatePrivatePractitionerToCase).not.toHaveBeenCalled();
    },
  );

  it.each(['EA', 'LEA', 'SOC'])(
    'should associate a private practitioner who filed a(n) %s for the filers',
    async eventCode => {
      mockCaseWithEntry({ eventCode });

      await submit([mockContactId], mockPrivatePractitionerUser);

      expect(associatePrivatePractitionerToCase).toHaveBeenCalledWith({
        authorizedUser: mockPrivatePractitionerUser,
        docketNumber: MOCK_CASE.docketNumber,
        representing: [mockContactId],
        user: { userId: mockPrivatePractitionerUser.userId },
      });
    },
  );

  it.each([
    ['was filed by another user', { userId: otherContactId }, notFiledError],
    ['has been stricken', { isStricken: true }, notFiledError],
    [
      'does not allow immediate association',
      { eventCode: 'NOI' },
      notFiledError,
    ],
    [
      'was filed for a different petitioner',
      { filers: [otherContactId] },
      filersNotListedError,
    ],
    ['has no filers', { filers: undefined }, filersNotListedError],
  ])(
    'should not associate a private practitioner when the entry %s',
    async (_description, overrides, expectedError) => {
      mockCaseWithEntry(overrides);

      await expect(
        submit([mockContactId], mockPrivatePractitionerUser),
      ).rejects.toThrow(expectedError);
      expect(associatePrivatePractitionerToCase).not.toHaveBeenCalled();
    },
  );

  it('should not associate a private practitioner when the entry covers only some of the filers', async () => {
    await expect(
      submit([mockContactId, otherContactId], mockPrivatePractitionerUser),
    ).rejects.toThrow(filersNotListedError);
    expect(associatePrivatePractitionerToCase).not.toHaveBeenCalled();
  });

  it.each([[[]], [undefined]])(
    'should not associate a private practitioner when filers is %p',
    async filers => {
      await expect(submit(filers, mockPrivatePractitionerUser)).rejects.toThrow(
        noFilersError,
      );
      expect(associatePrivatePractitionerToCase).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['private', mockPrivatePractitionerUser, 'privatePractitioners'],
    ['IRS', mockIrsPractitionerUser, 'irsPractitioners'],
  ])(
    'should do nothing when the %s practitioner is already on the case, even if it is sealed',
    async (_description, user, practitionersKey) => {
      getCaseByDocketNumber.mockResolvedValue({
        ...MOCK_CASE,
        docketEntries: [],
        isSealed: true,
        [practitionersKey]: [{ userId: user.userId }],
      });

      await expect(submit([], user)).resolves.toBeUndefined();
      expect(associatePrivatePractitionerToCase).not.toHaveBeenCalled();
      expect(associateIrsPractitionerToCase).not.toHaveBeenCalled();
    },
  );

  describe('IRS practitioner', () => {
    const irsNotFiledError =
      'IRS practitioner must file an entry of appearance to be associated with the case';
    const existingRespondent = { userId: otherContactId };

    const mockIrsCase = ({
      entry = {},
      irsPractitioners = [existingRespondent],
    }: { entry?: object; irsPractitioners?: object[] } = {}) =>
      getCaseByDocketNumber.mockResolvedValue({
        ...MOCK_CASE,
        docketEntries: [
          {
            ...entryOfAppearance,
            filers: [],
            userId: mockIrsPractitionerUser.userId,
            ...entry,
          },
        ],
        irsPractitioners,
      });

    const mockIrsUser = (practiceType: string) =>
      getUserById.mockResolvedValue({
        practiceType,
        role: ROLES.irsPractitioner,
        userId: mockIrsPractitionerUser.userId,
      } as any);

    beforeEach(() => {
      mockIrsUser(PRACTICE_TYPE.IRS);
    });

    it.each(['EA', 'LEA', 'SOC'])(
      'should associate them when they filed a(n) %s, without requiring filers',
      async eventCode => {
        mockIrsCase({ entry: { eventCode } });

        await submit(undefined, mockIrsPractitionerUser);

        expect(associateIrsPractitionerToCase).toHaveBeenCalledWith({
          authorizedUser: mockIrsPractitionerUser,
          docketNumber: MOCK_CASE.docketNumber,
          user: expect.objectContaining({
            userId: mockIrsPractitionerUser.userId,
          }),
        });
        expect(associatePrivatePractitionerToCase).not.toHaveBeenCalled();
      },
    );

    it('should associate them when they filed an Answer and the case has no respondent', async () => {
      mockIrsCase({ entry: { eventCode: 'A' }, irsPractitioners: [] });

      await submit(undefined, mockIrsPractitionerUser);

      expect(associateIrsPractitionerToCase).toHaveBeenCalled();
    });

    it.each([
      ['another user filed the entry', { userId: otherContactId }],
      ['the entry has been stricken', { isStricken: true }],
      ['the entry does not allow immediate association', { eventCode: 'NOI' }],
      ['they filed an Answer but a respondent exists', { eventCode: 'A' }],
    ])('should not associate them when %s', async (_description, entry) => {
      mockIrsCase({ entry });

      await expect(submit(undefined, mockIrsPractitionerUser)).rejects.toThrow(
        irsNotFiledError,
      );
      expect(associateIrsPractitionerToCase).not.toHaveBeenCalled();
    });

    it.each([
      ['has been stricken', { eventCode: 'A', isStricken: true }],
      ['was filed by another user', { eventCode: 'A', userId: otherContactId }],
      ['is not a valid first IRS document', { eventCode: 'NOI' }],
    ])(
      'should not associate them as first respondent when the filing %s',
      async (_description, entry) => {
        mockIrsCase({ entry, irsPractitioners: [] });

        await expect(
          submit(undefined, mockIrsPractitionerUser),
        ).rejects.toThrow(irsNotFiledError);
        expect(associateIrsPractitionerToCase).not.toHaveBeenCalled();
      },
    );

    it('should not associate a DOJ practitioner based on a first IRS document', async () => {
      mockIrsUser(PRACTICE_TYPE.DOJ);
      mockIrsCase({ entry: { eventCode: 'A' }, irsPractitioners: [] });

      await expect(submit(undefined, mockIrsPractitionerUser)).rejects.toThrow(
        irsNotFiledError,
      );
      expect(associateIrsPractitionerToCase).not.toHaveBeenCalled();
    });
  });
});
