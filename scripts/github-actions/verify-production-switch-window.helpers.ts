import fs from 'node:fs';
import { DateTime } from 'luxon';
import { getSundayMidnightForWorkflowStart } from './deployment-window.helpers';

type FetchFunction = typeof fetch;

type WorkflowRun = {
  run_started_at?: string;
};

export type ProductionSwitchWindow = {
  currentTimeEastern: string;
  targetMidnightEastern: string;
};

export const verifyProductionSwitchWindow = async ({
  fetchFunction = fetch,
  now = DateTime.now(),
  repository,
  token,
  workflowRunId,
}: {
  fetchFunction?: FetchFunction;
  now?: DateTime;
  repository: string;
  token: string;
  workflowRunId: string;
}): Promise<ProductionSwitchWindow> => {
  if (!token) {
    throw new Error('A GitHub token is required to verify the switch window');
  }

  const response = await fetchFunction(
    `https://api.github.com/repos/${repository}/actions/runs/${workflowRunId}`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
  );

  if (!response.ok) {
    throw new Error(
      `Unable to retrieve workflow start time (${response.status})`,
    );
  }

  const workflowRun = (await response.json()) as WorkflowRun;
  if (!workflowRun.run_started_at) {
    throw new Error('GitHub did not return the workflow run start time');
  }

  const currentTimeEastern = now.setZone('America/New_York');
  const targetSundayMidnight = getSundayMidnightForWorkflowStart(
    workflowRun.run_started_at,
  );

  if (currentTimeEastern < targetSundayMidnight) {
    throw new Error(
      `Production color switch is blocked until ${targetSundayMidnight.toISO()} America/New_York`,
    );
  }

  const currentTimeEasternISO = currentTimeEastern.toISO();
  const targetMidnightEastern = targetSundayMidnight.toISO();
  if (!currentTimeEasternISO || !targetMidnightEastern) {
    throw new Error('Unable to format the production switch window');
  }

  return {
    currentTimeEastern: currentTimeEasternISO,
    targetMidnightEastern,
  };
};

export const formatProductionSwitchWindowSummary = (
  result: ProductionSwitchWindow,
): string =>
  [
    '### Production color-switch time gate',
    '',
    `Workflow start target: ${result.targetMidnightEastern} America/New_York`,
    `Approval time: ${result.currentTimeEastern} America/New_York`,
    '',
  ].join('\n');

export const verifyProductionSwitchWindowAndWriteSummary = async ({
  fetchFunction,
  now,
  repository,
  summaryPath,
  token,
  workflowRunId,
}: {
  fetchFunction?: FetchFunction;
  now?: DateTime;
  repository: string;
  summaryPath: string;
  token: string;
  workflowRunId: string;
}): Promise<void> => {
  const result = await verifyProductionSwitchWindow({
    fetchFunction,
    now,
    repository,
    token,
    workflowRunId,
  });
  fs.appendFileSync(summaryPath, formatProductionSwitchWindowSummary(result));
};
