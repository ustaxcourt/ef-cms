import { DateTime } from 'luxon';
import {
  getSundayMidnightForWorkflowStart,
  hasReachedSundayMidnightForWorkflow,
} from './deployment-window.helpers';

describe('deployment-window.helpers', () => {
  describe('getSundayMidnightForWorkflowStart', () => {
    it('returns the next Sunday midnight across the daylight-saving transition', () => {
      const target = getSundayMidnightForWorkflowStart(
        '2026-03-07T23:00:00.000Z',
      );

      expect(target.toISO()).toBe('2026-03-08T00:00:00.000-05:00');
    });

    it('uses the next Sunday boundary when a workflow starts after Sunday midnight', () => {
      const target = getSundayMidnightForWorkflowStart(
        '2026-03-08T07:00:00.000Z',
      );

      expect(target.toISO()).toBe('2026-03-15T00:00:00.000-04:00');
    });

    it('uses the workflow start date when it is exactly Sunday midnight', () => {
      const target = getSundayMidnightForWorkflowStart(
        '2026-03-08T05:00:00.000Z',
      );

      expect(target.toISO()).toBe('2026-03-08T00:00:00.000-05:00');
    });

    it('rejects an invalid workflow start time', () => {
      expect(() => getSundayMidnightForWorkflowStart('not-a-time')).toThrow(
        'Invalid workflow start time: not-a-time',
      );
    });
  });

  describe('hasReachedSundayMidnightForWorkflow', () => {
    const workflowStartedAt = '2026-03-07T23:00:00.000Z';

    it('returns false before the target midnight', () => {
      const now = DateTime.fromISO('2026-03-08T04:59:00.000Z', {
        zone: 'utc',
      });

      expect(
        hasReachedSundayMidnightForWorkflow({ now, workflowStartedAt }),
      ).toBe(false);
    });

    it('returns true at the target midnight', () => {
      const now = DateTime.fromISO('2026-03-08T05:00:00.000Z', {
        zone: 'utc',
      });

      expect(
        hasReachedSundayMidnightForWorkflow({ now, workflowStartedAt }),
      ).toBe(true);
    });

    it('returns false before the next Sunday boundary after a Sunday start', () => {
      const now = DateTime.fromISO('2026-03-15T03:59:00.000Z', {
        zone: 'utc',
      });

      expect(
        hasReachedSundayMidnightForWorkflow({
          now,
          workflowStartedAt: '2026-03-08T07:00:00.000Z',
        }),
      ).toBe(false);
    });

    it('returns true at the next Sunday boundary after a Sunday start', () => {
      const now = DateTime.fromISO('2026-03-15T04:00:00.000Z', {
        zone: 'utc',
      });

      expect(
        hasReachedSundayMidnightForWorkflow({
          now,
          workflowStartedAt: '2026-03-08T07:00:00.000Z',
        }),
      ).toBe(true);
    });
  });
});
