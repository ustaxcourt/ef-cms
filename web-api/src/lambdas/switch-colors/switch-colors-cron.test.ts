import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import { GetParameterCommand } from '@aws-sdk/client-ssm';
import { DateTime } from 'luxon';
import {
  createSecretsManagerClient,
  createSsmClient,
  getCandidateParameterValue,
  getDispatchSecretValue,
  createSwitchColorHandler,
  handler,
  runSwitchColorDispatcher,
} from './switch-colors-cron';

const candidateValue = JSON.stringify({
  status: 'ready',
  workflowRunId: '12345',
  commitSha: 'a'.repeat(40),
  environment: 'prod',
  deployingColor: 'green',
  startedAt: '2026-03-07T23:00:00-05:00',
});

describe('switch-colors-cron', () => {
  const originalEnvironment = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.CIRCLE_MACHINE_USER_TOKEN;
    delete process.env.CIRCLE_WORKFLOW_ID;
  });

  afterEach(() => {
    process.env = { ...originalEnvironment };
    jest.restoreAllMocks();
  });

  it('reads the SSM candidate and treats a missing parameter as no candidate', async () => {
    const send = jest
      .fn()
      .mockResolvedValue({ Parameter: { Value: candidateValue } });

    await expect(
      getCandidateParameterValue({ send }, '/DAWSON/prod/candidate'),
    ).resolves.toBe(candidateValue);

    expect(send).toHaveBeenCalledTimes(1);
    expect(GetParameterCommand).toHaveBeenCalledWith({
      Name: '/DAWSON/prod/candidate',
      WithDecryption: true,
    });

    await expect(
      getCandidateParameterValue(
        { send: jest.fn().mockResolvedValue({}) },
        '/DAWSON/prod/candidate',
      ),
    ).resolves.toBeUndefined();

    await expect(
      getCandidateParameterValue(
        {
          send: jest.fn().mockRejectedValue(
            Object.assign(new Error('missing parameter'), {
              name: 'ParameterNotFound',
            }),
          ),
        },
        '/DAWSON/prod/candidate',
      ),
    ).resolves.toBeUndefined();
  });

  it('surfaces SSM failures other than a missing candidate', async () => {
    const error = new Error('SSM unavailable');

    await expect(
      getCandidateParameterValue(
        { send: jest.fn().mockRejectedValue(error) },
        '/DAWSON/prod/candidate',
      ),
    ).rejects.toBe(error);
  });

  it('reads the GitHub dispatch secret and rejects an empty Secrets Manager value', async () => {
    const send = jest.fn(
      (command: GetSecretValueCommand): Promise<{ SecretString?: string }> => {
        expect(command.input.SecretId).toBe('github-actions-dispatch');
        return Promise.resolve({
          SecretString: '{"clientId":"client-id","privateKey":"private-key"}',
        });
      },
    );

    await expect(
      getDispatchSecretValue({ send }, 'github-actions-dispatch'),
    ).resolves.toBe('{"clientId":"client-id","privateKey":"private-key"}');

    await expect(
      getDispatchSecretValue(
        { send: () => Promise.resolve({ SecretString: undefined }) },
        'github-actions-dispatch',
      ),
    ).rejects.toThrow(
      'GitHub Actions dispatch secret github-actions-dispatch is empty',
    );
  });

  it('reads the candidate and dispatches its switch workflow when due', async () => {
    const fetchFunction = jest
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const getCandidateValue = jest.fn().mockResolvedValue(candidateValue);
    const getSecretValue = jest
      .fn()
      .mockResolvedValue('{"clientId":"client-id","privateKey":"private-key"}');
    const createInstallationToken = jest
      .fn()
      .mockResolvedValue('installation-token');

    await runSwitchColorDispatcher({
      candidateParameterName: '/DAWSON/prod/candidate',
      createInstallationToken,
      fetchFunction,
      getCandidateValue,
      getSecretValue,
      now: DateTime.fromISO('2026-03-08T05:00:00Z', {
        zone: 'utc',
      }),
      repository: 'ustaxcourt/ef-cms',
      secretId: 'github-actions-dispatch',
      workflowFileName: 'switch-colors-and-cleanup.yml',
    });

    expect(getCandidateValue).toHaveBeenCalledWith('/DAWSON/prod/candidate');
    expect(getSecretValue).toHaveBeenCalledWith('github-actions-dispatch');
    expect(createInstallationToken).toHaveBeenCalledWith({
      clientId: 'client-id',
      privateKey: 'private-key',
      repository: 'ustaxcourt/ef-cms',
    });
    expect(fetchFunction).toHaveBeenCalled();
  });

  it('creates AWS clients and dispatches through the configured Lambda handler', async () => {
    process.env.CANDIDATE_PARAMETER_NAME = '/DAWSON/prod/candidate';
    process.env.GITHUB_ACTIONS_DISPATCH_SECRET_ID = 'github-actions-dispatch';
    process.env.GITHUB_REPOSITORY = 'ustaxcourt/ef-cms';
    process.env.SWITCH_WORKFLOW_FILE = 'switch-colors-and-cleanup.yml';
    process.env.AWS_REGION = 'us-west-2';

    const ssmSend = jest
      .fn()
      .mockResolvedValue({ Parameter: { Value: candidateValue } });
    const secretsSend = jest.fn().mockResolvedValue({
      SecretString: '{"clientId":"client-id","privateKey":"private-key"}',
    });
    const fetchFunction = jest
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const createInstallationToken = jest
      .fn()
      .mockResolvedValue('installation-token');
    const makeSsmClient = jest.fn().mockReturnValue({ send: ssmSend });
    const makeSecretsManagerClient = jest
      .fn()
      .mockReturnValue({ send: secretsSend });

    await expect(
      createSwitchColorHandler({
        createSecretsManagerClient: makeSecretsManagerClient,
        createInstallationToken,
        createSsmClient: makeSsmClient,
        fetchFunction,
        now: DateTime.fromISO('2026-03-08T05:00:00Z', { zone: 'utc' }),
      })(),
    ).resolves.toBeUndefined();

    expect(makeSsmClient).toHaveBeenCalledWith('us-west-2');
    expect(makeSecretsManagerClient).toHaveBeenCalledWith('us-west-2');
    expect(ssmSend).toHaveBeenCalledTimes(1);
    expect(secretsSend).toHaveBeenCalledWith(expect.any(GetSecretValueCommand));
    expect(createInstallationToken).toHaveBeenCalledWith({
      clientId: 'client-id',
      privateKey: 'private-key',
      repository: 'ustaxcourt/ef-cms',
    });
    expect(fetchFunction).toHaveBeenCalled();

    expect(createSsmClient('us-east-1')).toBeDefined();
    expect(createSecretsManagerClient('us-east-1')).toBeInstanceOf(
      SecretsManagerClient,
    );
  });

  it('continues to approve the CircleCI production switch job when configured', async () => {
    process.env.CIRCLE_MACHINE_USER_TOKEN = 'circle-token';
    process.env.CIRCLE_WORKFLOW_ID = 'circle-workflow-id';

    const approveCircleWorkflow = jest.fn().mockResolvedValue(undefined);
    const createSsmClient = jest.fn();
    const createSecretsManagerClient = jest.fn();

    await expect(
      createSwitchColorHandler({
        approveCircleWorkflow,
        createSecretsManagerClient,
        createSsmClient,
      })(),
    ).resolves.toBeUndefined();

    expect(approveCircleWorkflow).toHaveBeenCalledWith({
      apiToken: 'circle-token',
      jobName: 'wait-for-switch',
      workflowId: 'circle-workflow-id',
    });
    expect(createSsmClient).not.toHaveBeenCalled();
    expect(createSecretsManagerClient).not.toHaveBeenCalled();
  });

  it('requires the CircleCI API token when a CircleCI workflow ID is configured', async () => {
    delete process.env.CIRCLE_MACHINE_USER_TOKEN;
    process.env.CIRCLE_WORKFLOW_ID = 'circle-workflow-id';

    await expect(
      createSwitchColorHandler({
        createSecretsManagerClient: jest.fn(),
        createSsmClient: jest.fn(),
      })(),
    ).rejects.toThrow(
      'CIRCLE_MACHINE_USER_TOKEN is required for CircleCI color switch approvals',
    );
  });

  it('requires all dispatch configuration before starting clients', async () => {
    delete process.env.CANDIDATE_PARAMETER_NAME;
    delete process.env.GITHUB_ACTIONS_DISPATCH_SECRET_ID;
    delete process.env.GITHUB_REPOSITORY;
    delete process.env.SWITCH_WORKFLOW_FILE;

    await expect(handler()).rejects.toThrow(
      'CANDIDATE_PARAMETER_NAME, GITHUB_ACTIONS_DISPATCH_SECRET_ID, GITHUB_REPOSITORY, and SWITCH_WORKFLOW_FILE are required',
    );
  });

  it('handles a missing SSM parameter as an empty scheduled evaluation', async () => {
    process.env.CANDIDATE_PARAMETER_NAME = '/DAWSON/prod/candidate';
    process.env.GITHUB_ACTIONS_DISPATCH_SECRET_ID = 'github-actions-dispatch';
    process.env.GITHUB_REPOSITORY = 'ustaxcourt/ef-cms';
    process.env.SWITCH_WORKFLOW_FILE = 'switch-colors-and-cleanup.yml';
    delete process.env.AWS_REGION;

    const ssmSend = jest.fn().mockResolvedValue({ Parameter: undefined });
    const secretsSend = jest.fn();
    const createSsmClient = jest.fn().mockReturnValue({ send: ssmSend });
    const createSecretsManagerClient = jest.fn().mockReturnValue({
      send: secretsSend,
    });

    await expect(
      createSwitchColorHandler({
        createSecretsManagerClient,
        createSsmClient,
      })(),
    ).resolves.toBeUndefined();
    expect(createSsmClient).toHaveBeenCalledWith('us-east-1');
    expect(createSecretsManagerClient).toHaveBeenCalledWith('us-east-1');
    expect(ssmSend).toHaveBeenCalledWith(expect.any(GetParameterCommand));
    expect(secretsSend).not.toHaveBeenCalled();
  });
});
