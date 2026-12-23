import fs from 'node:fs';
import { calculateISODate } from '@shared/business/utilities/DateHandler';

type FetchFunction = typeof fetch;

type WorkflowRun = {
  head_branch: string;
  id: number;
};

export type DeploymentArtifact = {
  created_at: string;
  expired: boolean;
  id: number;
  name: string;
  size_in_bytes: number;
  workflow_run?: {
    head_branch?: string;
    id?: number;
  };
};

type ArtifactsResponse = {
  artifacts: DeploymentArtifact[];
  total_count: number;
};

type WorkflowRunsResponse = {
  total_count: number;
  workflow_runs: WorkflowRun[];
};

type ArtifactCategory = 'Cypress videos' | 'JUnit results' | 'test timings';

const MAX_ARTIFACT_RETENTION_DAYS = 30;

export const getWorkflowFilenameFromRef = (workflowRef: string): string => {
  const workflowPath = /^.+\/\.github\/workflows\/(.+)@.+$/u.exec(
    workflowRef,
  )?.[1];
  const workflowFilename = workflowPath?.split('/').pop();

  if (!workflowFilename) {
    throw new Error(
      'GITHUB_WORKFLOW_REF must identify a workflow file under .github/workflows.',
    );
  }

  return workflowFilename;
};

export type ArtifactRotationResult = {
  deletedArtifactIds: number[];
  retainedVideoArtifactIds: number[];
  runSizeInBytes: Record<ArtifactCategory, number>;
  retainedSizeInBytes: Record<ArtifactCategory, number>;
};

const GITHUB_API_HEADERS = ({ token }: { token: string }): HeadersInit => ({
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${token}`,
  'X-GitHub-Api-Version': '2022-11-28',
});

const requestJson = async <T>({
  fetchFunction,
  headers,
  method = 'GET',
  url,
}: {
  fetchFunction: FetchFunction;
  headers: HeadersInit;
  method?: string;
  url: string;
}): Promise<T> => {
  const response = await fetchFunction(url, {
    headers,
    method,
  });

  if (!response.ok) {
    throw new Error(
      `GitHub artifact rotation request failed (${response.status}): ${method} ${url}`,
    );
  }

  return (await response.json()) as T;
};

const deleteArtifact = async ({
  artifactId,
  fetchFunction,
  headers,
  repository,
}: {
  artifactId: number;
  fetchFunction: FetchFunction;
  headers: HeadersInit;
  repository: string;
}): Promise<void> => {
  const response = await fetchFunction(
    `https://api.github.com/repos/${repository}/actions/artifacts/${artifactId}`,
    {
      headers,
      method: 'DELETE',
    },
  );

  if (!response.ok) {
    throw new Error(
      `GitHub artifact rotation request failed (${response.status}): DELETE ${repository}/actions/artifacts/${artifactId}`,
    );
  }
};

const getWorkflowRuns = async ({
  branch,
  fetchFunction,
  headers,
  repository,
  workflowFilename,
}: {
  branch: string;
  fetchFunction: FetchFunction;
  headers: HeadersInit;
  repository: string;
  workflowFilename: string;
}): Promise<WorkflowRun[]> => {
  const workflowRuns: WorkflowRun[] = [];
  const createdAfter = calculateISODate({
    howMuch: -MAX_ARTIFACT_RETENTION_DAYS,
    units: 'days',
  }).slice(0, 10);
  let page = 1;
  let totalCount = 0;

  do {
    const url = new URL(
      `https://api.github.com/repos/${repository}/actions/workflows/${encodeURIComponent(workflowFilename)}/runs`,
    );
    url.searchParams.set('branch', branch);
    url.searchParams.set('created', `>${createdAfter}`);
    url.searchParams.set('per_page', '100');
    url.searchParams.set('page', String(page));

    const response = await requestJson<WorkflowRunsResponse>({
      fetchFunction,
      headers,
      url: url.toString(),
    });

    workflowRuns.push(...response.workflow_runs);
    totalCount = response.total_count;
    page += 1;
  } while (workflowRuns.length < totalCount);

  return workflowRuns;
};

const getArtifactsForWorkflowRun = async ({
  fetchFunction,
  headers,
  repository,
  workflowRun,
}: {
  fetchFunction: FetchFunction;
  headers: HeadersInit;
  repository: string;
  workflowRun: WorkflowRun;
}): Promise<DeploymentArtifact[]> => {
  const artifacts: DeploymentArtifact[] = [];
  let page = 1;
  let totalCount = 0;

  do {
    const response = await requestJson<ArtifactsResponse>({
      fetchFunction,
      headers,
      url: `https://api.github.com/repos/${repository}/actions/runs/${workflowRun.id}/artifacts?per_page=100&page=${page}`,
    });

    artifacts.push(
      ...response.artifacts.map(artifact => ({
        ...artifact,
        workflow_run: {
          ...artifact.workflow_run,
          head_branch: workflowRun.head_branch,
          id: workflowRun.id,
        },
      })),
    );
    totalCount = response.total_count;
    page += 1;
  } while (artifacts.length < totalCount);

  return artifacts;
};

const getAllWorkflowArtifacts = async ({
  branch,
  fetchFunction,
  headers,
  repository,
  workflowFilename,
}: {
  branch: string;
  fetchFunction: FetchFunction;
  headers: HeadersInit;
  repository: string;
  workflowFilename: string;
}): Promise<DeploymentArtifact[]> => {
  const workflowRuns = await getWorkflowRuns({
    branch,
    fetchFunction,
    headers,
    repository,
    workflowFilename,
  });
  const artifacts: DeploymentArtifact[] = [];

  for (const workflowRun of workflowRuns) {
    artifacts.push(
      ...(await getArtifactsForWorkflowRun({
        fetchFunction,
        headers,
        repository,
        workflowRun,
      })),
    );
  }

  return artifacts;
};

const isCurrentBranchArtifact = ({
  artifact,
  branch,
}: {
  artifact: DeploymentArtifact;
  branch: string;
}): boolean => artifact.workflow_run?.head_branch === branch;

const getArtifactCategory = ({
  artifactName,
  workflowFilename,
}: {
  artifactName: string;
  workflowFilename: string;
}): ArtifactCategory | undefined => {
  if (artifactName.startsWith(`${workflowFilename}-cypress-videos-`)) {
    return 'Cypress videos';
  }

  if (artifactName.startsWith(`${workflowFilename}-cypress-junit-`)) {
    return 'JUnit results';
  }

  if (
    artifactName.startsWith(`${workflowFilename}-historical-test-file-times-`)
  ) {
    return 'test timings';
  }

  return undefined;
};

const sumArtifactSizes = (
  artifacts: DeploymentArtifact[],
  workflowFilename: string,
): Record<ArtifactCategory, number> => {
  const sizeInBytes: Record<ArtifactCategory, number> = {
    'Cypress videos': 0,
    'JUnit results': 0,
    'test timings': 0,
  };

  for (const artifact of artifacts) {
    const category = getArtifactCategory({
      artifactName: artifact.name,
      workflowFilename,
    });
    if (category) {
      sizeInBytes[category] += artifact.size_in_bytes;
    }
  }

  return sizeInBytes;
};

export const rotateDeploymentArtifacts = async ({
  branch,
  currentRunId,
  fetchFunction = fetch,
  repository,
  token,
  workflowFilename,
}: {
  branch: string;
  currentRunId: number;
  fetchFunction?: FetchFunction;
  repository: string;
  token: string;
  workflowFilename: string;
}): Promise<ArtifactRotationResult> => {
  const headers = GITHUB_API_HEADERS({ token });
  const allArtifacts = await getAllWorkflowArtifacts({
    branch,
    fetchFunction,
    headers,
    repository,
    workflowFilename,
  });
  const branchArtifacts = allArtifacts.filter(
    artifact =>
      !artifact.expired && isCurrentBranchArtifact({ artifact, branch }),
  );
  const deploymentArtifacts = branchArtifacts.filter(
    artifact =>
      getArtifactCategory({
        artifactName: artifact.name,
        workflowFilename,
      }) !== undefined,
  );

  const videoArtifacts = deploymentArtifacts.filter(artifact =>
    artifact.name.startsWith(`${workflowFilename}-cypress-videos-`),
  );
  const currentVideoArtifacts = videoArtifacts.filter(
    artifact => artifact.workflow_run?.id === currentRunId,
  );

  const previousRunVideoArtifacts = videoArtifacts.filter(
    artifact =>
      artifact.workflow_run?.id !== undefined &&
      artifact.workflow_run.id !== currentRunId,
  );
  const mostRecentPreviousRunId = previousRunVideoArtifacts.sort(
    (left, right) => right.created_at.localeCompare(left.created_at),
  )[0]?.workflow_run?.id;

  const retainedVideoArtifacts =
    currentVideoArtifacts.length > 0
      ? currentVideoArtifacts
      : previousRunVideoArtifacts.filter(
          artifact => artifact.workflow_run?.id === mostRecentPreviousRunId,
        );

  const retainedVideoArtifactIds = new Set(
    retainedVideoArtifacts.map(artifact => artifact.id),
  );
  const deletedArtifactIds: number[] = [];

  for (const artifact of videoArtifacts) {
    if (!retainedVideoArtifactIds.has(artifact.id)) {
      await deleteArtifact({
        artifactId: artifact.id,
        fetchFunction,
        headers,
        repository,
      });
      deletedArtifactIds.push(artifact.id);
    }
  }

  const retainedArtifacts = deploymentArtifacts.filter(
    artifact =>
      !artifact.name.startsWith(`${workflowFilename}-cypress-videos-`) ||
      retainedVideoArtifactIds.has(artifact.id),
  );
  const currentRunArtifacts = branchArtifacts.filter(
    artifact => artifact.workflow_run?.id === currentRunId,
  );

  return {
    deletedArtifactIds,
    retainedVideoArtifactIds: [...retainedVideoArtifactIds],
    retainedSizeInBytes: sumArtifactSizes(retainedArtifacts, workflowFilename),
    runSizeInBytes: sumArtifactSizes(currentRunArtifacts, workflowFilename),
  };
};

export const formatDeploymentArtifactSummary = ({
  result,
  workflowFilename,
}: {
  result: ArtifactRotationResult;
  workflowFilename: string;
}): string =>
  [
    `### ${workflowFilename} artifact usage`,
    '',
    '| Artifact storage measurement | Compressed bytes |',
    '| --- | ---: |',
    `| Current-run Cypress videos | ${result.runSizeInBytes['Cypress videos']} |`,
    `| Current-run JUnit results | ${result.runSizeInBytes['JUnit results']} |`,
    `| Current-run test timings | ${result.runSizeInBytes['test timings']} |`,
    `| Retained branch Cypress videos | ${result.retainedSizeInBytes['Cypress videos']} |`,
    `| Retained branch JUnit results | ${result.retainedSizeInBytes['JUnit results']} |`,
    `| Retained branch test timings | ${result.retainedSizeInBytes['test timings']} |`,
    '',
    `Retained video artifact IDs: ${result.retainedVideoArtifactIds.join(', ') || 'none'}`,
    `Deleted older video artifact IDs: ${result.deletedArtifactIds.join(', ') || 'none'}`,
  ].join('\n');

export const rotateDeploymentArtifactsAndWriteSummary = async ({
  branch,
  currentRunId,
  fetchFunction,
  repository,
  summaryPath,
  token,
  workflowRef,
}: {
  branch: string;
  currentRunId: string;
  fetchFunction?: FetchFunction;
  repository: string;
  summaryPath: string;
  token: string;
  workflowRef: string;
}): Promise<void> => {
  const parsedRunId = Number(currentRunId);
  if (!Number.isSafeInteger(parsedRunId) || parsedRunId < 1) {
    throw new Error('GITHUB_RUN_ID must be a positive safe integer');
  }

  const workflowFilename = getWorkflowFilenameFromRef(workflowRef);
  const result = await rotateDeploymentArtifacts({
    branch,
    currentRunId: parsedRunId,
    fetchFunction,
    repository,
    token,
    workflowFilename,
  });
  fs.appendFileSync(
    summaryPath,
    `${formatDeploymentArtifactSummary({ result, workflowFilename })}\n`,
  );
};
