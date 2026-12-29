import { DateTime } from 'luxon';
import {
  isProductionDeploymentCandidateDue,
  parseProductionDeploymentCandidate,
  validateProductionDeploymentCandidateForSwitch,
} from './deployment-candidate.helpers';

const candidateValue = JSON.stringify({
  status: 'ready',
  workflowRunId: '12345',
  commitSha: 'a'.repeat(40),
  environment: 'prod',
  deployingColor: 'green',
  startedAt: '2026-03-07T23:00:00.000Z',
  readyAt: '2026-03-08T05:10:00.000Z',
});

describe('deployment-candidate.helpers', () => {
  describe('parseProductionDeploymentCandidate', () => {
    it('parses a valid production candidate', () => {
      expect(parseProductionDeploymentCandidate(candidateValue)).toEqual({
        status: 'ready',
        workflowRunId: '12345',
        commitSha: 'a'.repeat(40),
        environment: 'prod',
        deployingColor: 'green',
        startedAt: '2026-03-07T23:00:00.000Z',
        readyAt: '2026-03-08T05:10:00.000Z',
      });
    });

    it('preserves optional switch tracking fields', () => {
      expect(
        parseProductionDeploymentCandidate(
          JSON.stringify({
            ...JSON.parse(candidateValue),
            switchWorkflowRunId: '67890',
            switchedAt: '2026-03-08T05:30:00Z',
          }),
        ),
      ).toEqual({
        ...JSON.parse(candidateValue),
        switchWorkflowRunId: '67890',
        switchedAt: '2026-03-08T05:30:00Z',
      });
    });

    it('omits optional fields when they are not strings', () => {
      expect(
        parseProductionDeploymentCandidate(
          JSON.stringify({
            status: 'ready',
            workflowRunId: '12345',
            commitSha: 'a'.repeat(40),
            environment: 'prod',
            deployingColor: 'green',
            startedAt: '2026-03-07T23:00:00.000Z',
            readyAt: 123,
            switchWorkflowRunId: null,
            switchedAt: false,
          }),
        ),
      ).toEqual({
        status: 'ready',
        workflowRunId: '12345',
        commitSha: 'a'.repeat(40),
        environment: 'prod',
        deployingColor: 'green',
        startedAt: '2026-03-07T23:00:00.000Z',
      });
    });

    it('rejects invalid JSON and missing fields', () => {
      expect(() => parseProductionDeploymentCandidate('{')).toThrow(
        'Production deployment candidate is not valid JSON',
      );
      expect(() => parseProductionDeploymentCandidate('{}')).toThrow(
        'Production deployment candidate is missing required fields',
      );
    });

    it('rejects invalid candidate fields and start times', () => {
      const base = JSON.parse(candidateValue) as Record<string, unknown>;
      for (const updates of [
        { status: 'unknown' },
        { workflowRunId: 'abc' },
        { commitSha: 'short' },
        { environment: 'staging' },
        { deployingColor: 'red' },
      ]) {
        expect(() =>
          parseProductionDeploymentCandidate(
            JSON.stringify({ ...base, ...updates }),
          ),
        ).toThrow('Production deployment candidate has invalid fields');
      }

      expect(() =>
        parseProductionDeploymentCandidate(
          JSON.stringify({ ...base, startedAt: 'invalid' }),
        ),
      ).toThrow('Production deployment candidate has an invalid start time');
    });
  });

  describe('isProductionDeploymentCandidateDue', () => {
    const candidate = parseProductionDeploymentCandidate(candidateValue);

    it('is false before Sunday midnight Eastern and true at the boundary', () => {
      expect(
        isProductionDeploymentCandidateDue({
          candidate,
          now: DateTime.fromISO('2026-03-08T04:59:00.000Z', { zone: 'utc' }),
        }),
      ).toBe(false);
      expect(
        isProductionDeploymentCandidateDue({
          candidate,
          now: DateTime.fromISO('2026-03-08T05:00:00.000Z', { zone: 'utc' }),
        }),
      ).toBe(true);
    });

    it('ignores candidates that are not ready', () => {
      expect(
        isProductionDeploymentCandidateDue({
          candidate: { ...candidate, status: 'deploying' },
          now: DateTime.fromISO('2026-03-08T06:00:00.000Z', { zone: 'utc' }),
        }),
      ).toBe(false);
    });
  });

  describe('validateProductionDeploymentCandidateForSwitch', () => {
    const candidate = parseProductionDeploymentCandidate(candidateValue);
    const now = DateTime.fromISO('2026-03-08T05:00:00.000Z', { zone: 'utc' });

    it('accepts the current candidate at or after the boundary', () => {
      expect(
        validateProductionDeploymentCandidateForSwitch({
          candidate,
          currentDeployingColor: 'green',
          expectedWorkflowRunId: '12345',
          now,
          overrideTimeWindow: false,
        }),
      ).toEqual(candidate);
    });

    it('allows an explicit hotfix override before the boundary', () => {
      expect(
        validateProductionDeploymentCandidateForSwitch({
          candidate,
          currentDeployingColor: 'green',
          expectedWorkflowRunId: '12345',
          now: DateTime.fromISO('2026-03-08T04:00:00.000Z', { zone: 'utc' }),
          overrideTimeWindow: true,
        }),
      ).toEqual(candidate);
    });

    it('rejects non-ready, stale, wrong-color, and early candidates', () => {
      const validate = (
        updates: Partial<typeof candidate>,
        expectedWorkflowRunId = '12345',
        currentDeployingColor = 'green',
      ): void => {
        validateProductionDeploymentCandidateForSwitch({
          candidate: { ...candidate, ...updates },
          currentDeployingColor,
          expectedWorkflowRunId,
          now: DateTime.fromISO('2026-03-08T04:00:00.000Z', { zone: 'utc' }),
          overrideTimeWindow: false,
        });
      };

      expect(() => validate({ status: 'deploying' })).toThrow(
        'is deploying, not ready',
      );
      expect(() => validate({}, '54321')).toThrow('is no longer current');
      expect(() => validate({}, '12345', 'blue')).toThrow(
        'targets green, but the current deploying color is blue',
      );
      expect(() => validate({})).toThrow(
        'blocked until the Sunday midnight Eastern boundary',
      );
    });
  });
});
