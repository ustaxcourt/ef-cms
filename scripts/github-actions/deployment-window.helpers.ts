import { DateTime } from 'luxon';

const EASTERN_TIME_ZONE = 'America/New_York';

export const getSundayMidnightForWorkflowStart = (
  workflowStartedAt: string,
): DateTime => {
  const workflowStart = DateTime.fromISO(workflowStartedAt, {
    zone: 'utc',
  }).setZone(EASTERN_TIME_ZONE);

  if (!workflowStart.isValid) {
    throw new Error(`Invalid workflow start time: ${workflowStartedAt}`);
  }

  return workflowStart.set({ weekday: 7 }).startOf('day');
};

export const hasReachedSundayMidnightForWorkflow = ({
  now,
  workflowStartedAt,
}: {
  now: DateTime;
  workflowStartedAt: string;
}): boolean => {
  return (
    now.setZone(EASTERN_TIME_ZONE) >=
    getSundayMidnightForWorkflowStart(workflowStartedAt)
  );
};
