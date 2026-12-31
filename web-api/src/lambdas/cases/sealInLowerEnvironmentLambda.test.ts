jest.mock('../../applicationContext');
jest.mock('@web-api/business/useCaseHelper/sealInLowerEnvironment');
jest.mock('@web-api/utilities/logger/getDawsonLogger');

import {
  ROLE_PERMISSIONS,
  isAuthorized,
} from '@shared/authorization/authorizationClientService';
import {
  ServerApplicationContext,
  createApplicationContext as createApplicationContextMock,
} from '../../applicationContext';
import { getDawsonLogger as getDawsonLoggerMock } from '@web-api/utilities/logger/getDawsonLogger';
import { getUniqueId } from '@shared/sharedAppContext';
import { isAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { sealInLowerEnvironment as sealInLowerEnvironmentMock } from '@web-api/business/useCaseHelper/sealInLowerEnvironment';
import { sealInLowerEnvironmentLambda } from './sealInLowerEnvironmentLambda';
import type { SNSEvent } from 'aws-lambda';

describe('sealInLowerEnvironmentLambda', () => {
  const createApplicationContext = jest.mocked(createApplicationContextMock);
  const sealInLowerEnvironment = jest.mocked(sealInLowerEnvironmentMock);
  const getDawsonLogger = jest.mocked(getDawsonLoggerMock);
  const mockAddUser = jest.fn();
  const mockApplicationContext = {
    getUniqueId,
  } as unknown as ServerApplicationContext;

  beforeEach(() => {
    jest.clearAllMocks();
    createApplicationContext.mockReturnValue(mockApplicationContext);
    getDawsonLogger.mockReturnValue({
      addUser: mockAddUser,
    } as unknown as ReturnType<typeof getDawsonLoggerMock>);
    sealInLowerEnvironment.mockResolvedValue([undefined]);
  });

  it('should parse SNS records and invoke sealInLowerEnvironment with an authorized docketclerk AuthUser', async () => {
    const event = {
      Records: [
        {
          Sns: {
            Message: JSON.stringify({ docketNumber: '8874-26' }),
          },
        },
        {
          Sns: {
            Message: JSON.stringify({ docketNumber: '101-20' }),
          },
        },
      ],
    } as unknown as SNSEvent;

    const result = await sealInLowerEnvironmentLambda(event);

    expect(sealInLowerEnvironment).toHaveBeenCalledTimes(1);
    const [passedContext, passedRecords, passedUser] =
      sealInLowerEnvironment.mock.calls[0];

    expect(passedContext).toBe(mockApplicationContext);
    expect(passedRecords).toEqual([
      { docketNumber: '8874-26' },
      { docketNumber: '101-20' },
    ]);
    const UUID_V4_REGEX =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    expect(passedUser).toEqual({
      email: 'system@ustc.gov',
      name: 'ustc automated system',
      role: 'docketclerk',
      userId: expect.stringMatching(UUID_V4_REGEX),
    });
    expect(isAuthUser(passedUser)).toBe(true);
    expect(isAuthorized(passedUser, ROLE_PERMISSIONS.SEAL_CASE)).toBe(true);
    expect(mockAddUser).toHaveBeenCalledWith({ user: passedUser });
    expect(result).toEqual([undefined]);
  });
});
