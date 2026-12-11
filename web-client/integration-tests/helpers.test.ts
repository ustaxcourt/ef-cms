import axios, { AxiosHeaders, AxiosResponse } from 'axios';
import {
  embedWithLegalIpsumText,
  gotoRoute,
  loginAsOperation,
  uploadPetition,
  waitForCondition,
  verifySortedReceivedAtDateOfPendingItems,
  fakeFile,
} from './helpers';
import { userMap } from '../../shared/src/test/mockUserTokenMap';
import { saveDocumentFromLambda } from '@web-api/persistence/s3/saveDocumentFromLambda';

jest.mock('@web-api/persistence/s3/saveDocumentFromLambda');

describe('helpers', () => {
  describe('uploadPetition', () => {
    afterEach(() => {
      jest.restoreAllMocks();
      jest.mocked(saveDocumentFromLambda).mockReset();
    });

    it('uploads petition and STIN files under unique keys before creating each case', async () => {
      jest.mocked(saveDocumentFromLambda).mockResolvedValue(undefined);
      const caseResponse: AxiosResponse = {
        config: { headers: new AxiosHeaders() },
        data: { docketNumber: '100-26' },
        headers: new AxiosHeaders(),
        status: 201,
        statusText: 'Created',
      };
      const createCaseRequestBodies: Array<{
        petitionFileId: string;
        stinFileId: string;
      }> = [];
      const createCaseRequest = jest
        .spyOn(axios, 'post')
        .mockImplementation((_url, requestBody) => {
          if (
            typeof requestBody !== 'object' ||
            requestBody === null ||
            !('petitionFileId' in requestBody) ||
            !('stinFileId' in requestBody) ||
            typeof requestBody.petitionFileId !== 'string' ||
            typeof requestBody.stinFileId !== 'string'
          ) {
            throw new Error('Create-case request is missing document IDs');
          }

          createCaseRequestBodies.push({
            petitionFileId: requestBody.petitionFileId,
            stinFileId: requestBody.stinFileId,
          });
          return Promise.resolve(caseResponse);
        });
      const cerebralTest = { setState: jest.fn() };

      await uploadPetition(cerebralTest);
      await uploadPetition(cerebralTest);

      const uploadedFileIds = createCaseRequestBodies.flatMap(
        ({ petitionFileId, stinFileId }) => [petitionFileId, stinFileId],
      );
      const saveDocumentFromLambdaMock = jest.mocked(saveDocumentFromLambda);
      const savedFileIds = saveDocumentFromLambdaMock.mock.calls.map(
        ([{ key }]) => key,
      );

      expect(uploadedFileIds).toHaveLength(4);
      expect(new Set(uploadedFileIds).size).toBe(uploadedFileIds.length);
      expect(savedFileIds).toEqual(uploadedFileIds);
      expect(saveDocumentFromLambdaMock).toHaveBeenCalledTimes(4);
      const saveCallOrder = saveDocumentFromLambdaMock.mock.invocationCallOrder;
      const createCaseCallOrder = createCaseRequest.mock.invocationCallOrder;
      expect(Math.max(saveCallOrder[0], saveCallOrder[1])).toBeLessThan(
        createCaseCallOrder[0],
      );
      expect(Math.max(saveCallOrder[2], saveCallOrder[3])).toBeLessThan(
        createCaseCallOrder[1],
      );
      expect(saveDocumentFromLambdaMock).toHaveBeenNthCalledWith(1, {
        document: fakeFile,
        key: uploadedFileIds[0],
      });
    });
  });

  describe('loginAsOperation', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('allows a login to take longer than the default Jest test timeout', async () => {
      jest.useFakeTimers();
      const email = 'petitioner@example.com';
      const expectedUser = userMap[email];
      const loginDelayMs = 31000;
      const loginStartedAt = jest.now();
      const cerebralTest = {
        runSequence: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn((statePath: string) => {
          const loginIsReady = jest.now() - loginStartedAt >= loginDelayMs;
          switch (statePath) {
            case 'user.userId':
              return loginIsReady ? expectedUser.userId : undefined;
            case 'user.role':
              return loginIsReady ? expectedUser['custom:role'] : undefined;
            case 'token':
              return loginIsReady ? 'test-token' : undefined;
            case 'user.email':
              return loginIsReady ? email : undefined;
            default:
              return undefined;
          }
        }),
      };

      const loginPromise = loginAsOperation(cerebralTest, email);
      await jest.advanceTimersByTimeAsync(loginDelayMs);

      await expect(loginPromise).resolves.toBeUndefined();
      expect(jest.now() - loginStartedAt).toBeGreaterThanOrEqual(loginDelayMs);
    });

    it('surfaces login errors without waiting for the timeout', async () => {
      const email = 'petitioner@example.com';
      const alertError = { message: 'Invalid credentials' };
      const cerebralTest = {
        runSequence: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn((statePath: string) => {
          if (statePath === 'alertError') {
            return alertError;
          }
          return undefined;
        }),
      };

      await expect(loginAsOperation(cerebralTest, email)).rejects.toThrow(
        `Unable to log into ${email}; current user email is (none), id is (none), role is (none): ${JSON.stringify(
          alertError,
        )}`,
      );
    });

    it('fails immediately when a different user is logged in', async () => {
      jest.useFakeTimers();
      const email = 'petitioner@example.com';
      const loggedInEmail = 'docketclerk@example.com';
      const loggedInUser = userMap[loggedInEmail];
      const cerebralTest = {
        runSequence: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn((statePath: string) => {
          switch (statePath) {
            case 'user.email':
              return loggedInEmail;
            case 'user.userId':
              return loggedInUser.userId;
            case 'user.role':
              return loggedInUser['custom:role'];
            case 'token':
              return 'test-token';
            default:
              return undefined;
          }
        }),
      };

      await expect(loginAsOperation(cerebralTest, email)).rejects.toThrow(
        `Unable to log into ${email}; current user email is ${loggedInEmail}, id is ${loggedInUser.userId}, role is ${loggedInUser['custom:role']}: undefined`,
      );
      expect(jest.getTimerCount()).toBe(0);
    });

    it('does not accept an authenticated user when the email is unavailable', async () => {
      jest.useFakeTimers();
      const email = 'petitioner@example.com';
      const expectedUser = userMap[email];
      const cerebralTest = {
        runSequence: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn((statePath: string) => {
          switch (statePath) {
            case 'user.userId':
              return expectedUser.userId;
            case 'user.role':
              return expectedUser['custom:role'];
            case 'token':
              return 'test-token';
            default:
              return undefined;
          }
        }),
      };

      const loginPromise = loginAsOperation(cerebralTest, email);
      const rejection = loginPromise.then(
        () => undefined,
        error => error,
      );
      await jest.advanceTimersByTimeAsync(120000);

      await expect(rejection).resolves.toMatchObject({
        message: `Unable to log into ${email} within 120000ms; current user email is (none), id is ${expectedUser.userId}, role is ${expectedUser['custom:role']}, token present: true; alert: undefined`,
      });
    });

    it('does not accept an authenticated user with the expected email but wrong identity', async () => {
      jest.useFakeTimers();
      const email = 'petitioner@example.com';
      const wrongUser = userMap['docketclerk@example.com'];
      const cerebralTest = {
        runSequence: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn((statePath: string) => {
          switch (statePath) {
            case 'user.userId':
              return wrongUser.userId;
            case 'user.role':
              return wrongUser['custom:role'];
            case 'user.email':
              return email;
            case 'token':
              return 'test-token';
            default:
              return undefined;
          }
        }),
      };

      await expect(loginAsOperation(cerebralTest, email)).rejects.toThrow(
        `Unable to log into ${email}; current user email is ${email}, id is ${wrongUser.userId}, role is ${wrongUser['custom:role']}: undefined`,
      );
      expect(jest.getTimerCount()).toBe(0);
    });

    it('does not accept a user id without an authentication token', async () => {
      jest.useFakeTimers();
      const email = 'petitioner@example.com';
      const expectedUser = userMap[email];
      const cerebralTest = {
        runSequence: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn((statePath: string) => {
          if (statePath === 'user.userId') {
            return expectedUser.userId;
          }
          if (statePath === 'user.role') {
            return expectedUser['custom:role'];
          }
          return undefined;
        }),
      };

      const loginPromise = loginAsOperation(cerebralTest, email);
      const rejection = loginPromise.then(
        () => undefined,
        error => error,
      );
      await jest.advanceTimersByTimeAsync(120000);

      await expect(rejection).resolves.toMatchObject({
        message: `Unable to log into ${email} within 120000ms; current user email is (none), id is ${expectedUser.userId}, role is ${expectedUser['custom:role']}, token present: false; alert: undefined`,
      });
    });

    it('rejects emails that do not match a seeded user', async () => {
      const cerebralTest = {
        runSequence: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn(),
      };

      await expect(
        loginAsOperation(cerebralTest, 'not-seeded@example.com'),
      ).rejects.toThrow('No seeded user found for not-seeded@example.com');
      expect(cerebralTest.runSequence).not.toHaveBeenCalled();
    });
  });

  describe('waitForCondition', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('resolves once the condition is met', async () => {
      jest.useFakeTimers();
      const condition = jest
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValue(true);
      const waitPromise = waitForCondition({
        booleanExpressionCondition: condition,
        maxWait: 20,
        refreshInterval: 10,
      });

      await jest.advanceTimersByTimeAsync(10);

      await expect(waitPromise).resolves.toBe(10);
      expect(condition).toHaveBeenCalledTimes(2);
    });

    it('awaits asynchronous conditions while polling', async () => {
      jest.useFakeTimers();
      const condition = jest
        .fn()
        .mockResolvedValueOnce(false)
        .mockResolvedValue(true);
      const waitPromise = waitForCondition({
        booleanExpressionCondition: condition,
        maxWait: 20,
        refreshInterval: 10,
      });

      await jest.advanceTimersByTimeAsync(10);

      await expect(waitPromise).resolves.toBe(10);
      expect(condition).toHaveBeenCalledTimes(2);
    });

    it('rejects when the condition is not met before the timeout', async () => {
      jest.useFakeTimers();
      const condition = jest.fn().mockReturnValue(false);
      const waitPromise = waitForCondition({
        booleanExpressionCondition: condition,
        maxWait: 15,
        refreshInterval: 10,
      });
      const rejection = waitPromise.then(
        () => undefined,
        error => error,
      );

      await jest.advanceTimersByTimeAsync(15);

      await expect(rejection).resolves.toMatchObject({
        message: 'Condition was not met within 15ms',
      });
      expect(condition).toHaveBeenCalledTimes(3);
    });

    it('rejects a non-positive polling interval', async () => {
      await expect(
        waitForCondition({
          booleanExpressionCondition: () => false,
          refreshInterval: 0,
        }),
      ).rejects.toThrow('refreshInterval must be greater than zero');
    });
  });

  describe('gotoRoute', () => {
    it('should invoke the expected documents route definition', async () => {
      const cbSpy = jest.fn().mockResolvedValue('awesome');
      const routes = [
        {
          cb: cbSpy,
          route: '/case-detail/*/documents/*',
        },
      ];
      const results = await gotoRoute(
        routes,
        '/case-detail/abc-123-Z/documents/123-ABC-T',
      );
      expect(results).toEqual('awesome');
      expect(cbSpy).toHaveBeenCalledWith('abc-123-Z', '123-ABC-T');
    });

    it('should invoke the expected messages route definition', async () => {
      const cbSpy = jest.fn().mockResolvedValue('awesome');
      const routes = [
        {
          cb: cbSpy,
          route: '/messages..',
        },
      ];
      const results = await gotoRoute(routes, '/messages/section/inbox');
      expect(results).toEqual('awesome');
      expect(cbSpy).toHaveBeenCalledWith('/section/inbox');
    });

    it('should invoke the expected root route definition', async () => {
      const cbSpy = jest.fn().mockResolvedValue('awesome');
      const routes = [
        {
          cb: cbSpy,
          route: '/',
        },
        {
          cb: () => null,
          route: '/messages..',
        },
      ];
      const results = await gotoRoute(routes, '/');
      expect(results).toEqual('awesome');
      expect(cbSpy).toHaveBeenCalled();
    });
  });

  describe('embedWithLegalIpsumText', () => {
    it('returns some pre-defined dummy text with the given phrase embedded', () => {
      const text = embedWithLegalIpsumText('podcasts about peanut butter');

      expect(text).toContain('While this license do not apply to');
      expect(text).toContain('podcasts about peanut butter');
      expect(text).toContain('related documents be drafted in English');
    });
  });

  describe('verifySortedReceivedAtDateOfPendingItems', () => {
    const getSortedISODates = (): { receivedAt: string }[] => [
      {
        receivedAt: '1980-01-01T05:00:00.000Z',
      },
      {
        receivedAt: '1989-01-01T05:00:00.000Z',
      },
      {
        receivedAt: '1990-01-01T05:00:00.000Z',
      },
      {
        receivedAt: '1998-01-01T05:00:00.000Z',
      },
    ];
    it('should return true if ISO dates of pending items are sorted chronologically', () => {
      const isSorted =
        verifySortedReceivedAtDateOfPendingItems(getSortedISODates());
      expect(isSorted).toEqual(true);
    });
    it('should return false if ISO dates of pending items are not sorted chronologically', () => {
      const unsortedISODates = [
        {
          receivedAt: '1999-01-01T05:00:00.000Z',
        },
        ...getSortedISODates(),
      ];
      const isSorted =
        verifySortedReceivedAtDateOfPendingItems(unsortedISODates);
      expect(isSorted).toEqual(false);
    });
  });
});
