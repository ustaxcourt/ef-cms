import {
  GetParameterCommand,
  PutParameterCommand,
  SSMClient,
} from '@aws-sdk/client-ssm';
import { DateTime } from 'luxon';
import { mockClient } from 'aws-sdk-client-mock';
import { validateProductionSwitchCandidate } from './validate-production-switch-candidate.helpers';

const readyCandidate = JSON.stringify({
  status: 'ready',
  workflowRunId: '12345',
  commitSha: 'a'.repeat(40),
  environment: 'prod',
  deployingColor: 'green',
  startedAt: '2026-03-07T23:00:00-05:00',
  readyAt: '2026-03-08T05:10:00Z',
});

const ssmClient = mockClient(SSMClient);

describe('validate-production-switch-candidate.helpers', () => {
  const parameterName = '/DAWSON/prod/github-actions-deployment-candidate';
  const switchWorkflowRunId = '67890';

  beforeEach(() => {
    ssmClient.reset();
  });

  it('claims a valid production candidate with a time-window override', async () => {
    ssmClient.on(GetParameterCommand).resolves({
      Parameter: { Value: readyCandidate },
    });
    ssmClient.on(PutParameterCommand).resolves({});

    await validateProductionSwitchCandidate({
      currentDeployingColor: 'green',
      overrideTimeWindow: 'true',
      parameterName,
      switchWorkflowRunId,
      workflowRunId: '12345',
    });

    expect(ssmClient.commandCalls(GetParameterCommand)).toHaveLength(1);
    expect(
      ssmClient.commandCalls(GetParameterCommand)[0].args[0].input,
    ).toEqual({
      Name: parameterName,
    });
    expect(
      ssmClient.commandCalls(PutParameterCommand)[0].args[0].input,
    ).toEqual({
      Name: parameterName,
      Overwrite: true,
      Type: 'String',
      Value: JSON.stringify({
        ...JSON.parse(readyCandidate),
        status: 'switching',
        switchWorkflowRunId,
      }),
    });
  });

  it('claims a candidate at the scheduled Sunday boundary without an override', async () => {
    ssmClient.on(GetParameterCommand).resolves({
      Parameter: { Value: readyCandidate },
    });
    ssmClient.on(PutParameterCommand).resolves({});

    await expect(
      validateProductionSwitchCandidate({
        currentDeployingColor: 'green',
        now: DateTime.fromISO('2026-03-08T05:00:00Z', { zone: 'utc' }),
        overrideTimeWindow: 'false',
        parameterName,
        switchWorkflowRunId,
        workflowRunId: '12345',
      }),
    ).resolves.toBeUndefined();

    expect(ssmClient.commandCalls(PutParameterCommand)).toHaveLength(1);
  });

  it('rejects a missing candidate without claiming it', async () => {
    ssmClient.on(GetParameterCommand).resolves({});

    await expect(
      validateProductionSwitchCandidate({
        currentDeployingColor: 'green',
        overrideTimeWindow: 'true',
        parameterName,
        switchWorkflowRunId,
        workflowRunId: '12345',
      }),
    ).rejects.toThrow(
      `Production deployment candidate ${parameterName} has no value`,
    );

    expect(ssmClient.commandCalls(PutParameterCommand)).toHaveLength(0);
  });

  it('rejects an invalid override value before reading the candidate', async () => {
    await expect(
      validateProductionSwitchCandidate({
        currentDeployingColor: 'green',
        overrideTimeWindow: 'yes',
        parameterName,
        switchWorkflowRunId,
        workflowRunId: '12345',
      }),
    ).rejects.toThrow('OVERRIDE_TIME_WINDOW must be true or false');

    expect(ssmClient.commandCalls(GetParameterCommand)).toHaveLength(0);
  });

  it('rejects a stale candidate without claiming it', async () => {
    ssmClient.on(GetParameterCommand).resolves({
      Parameter: { Value: readyCandidate },
    });

    await expect(
      validateProductionSwitchCandidate({
        currentDeployingColor: 'green',
        now: DateTime.fromISO('2026-03-08T05:00:00Z', { zone: 'utc' }),
        overrideTimeWindow: 'false',
        parameterName,
        switchWorkflowRunId,
        workflowRunId: '54321',
      }),
    ).rejects.toThrow('is no longer current');

    expect(ssmClient.commandCalls(PutParameterCommand)).toHaveLength(0);
  });

  it('rejects a candidate before the Sunday boundary without claiming it', async () => {
    ssmClient.on(GetParameterCommand).resolves({
      Parameter: { Value: readyCandidate },
    });

    await expect(
      validateProductionSwitchCandidate({
        currentDeployingColor: 'green',
        now: DateTime.fromISO('2026-03-08T04:00:00Z', { zone: 'utc' }),
        overrideTimeWindow: 'false',
        parameterName,
        switchWorkflowRunId,
        workflowRunId: '12345',
      }),
    ).rejects.toThrow(
      'Production color switch is blocked until the Sunday midnight Eastern boundary',
    );

    expect(ssmClient.commandCalls(PutParameterCommand)).toHaveLength(0);
  });

  it('validates the deploying color even when the time-window override is set', async () => {
    ssmClient.on(GetParameterCommand).resolves({
      Parameter: { Value: readyCandidate },
    });

    await expect(
      validateProductionSwitchCandidate({
        currentDeployingColor: 'blue',
        now: DateTime.fromISO('2026-03-08T04:00:00Z', { zone: 'utc' }),
        overrideTimeWindow: 'true',
        parameterName,
        switchWorkflowRunId,
        workflowRunId: '12345',
      }),
    ).rejects.toThrow('targets green, but the current deploying color is blue');

    expect(ssmClient.commandCalls(PutParameterCommand)).toHaveLength(0);
  });
});
