import fs from 'node:fs';

type FetchFunction = typeof fetch;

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

type ArtifactCategory = 'Cypress videos' | 'JUnit results' | 'test timings';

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

const getAllArtifacts = async ({
  fetchFunction,
  headers,
  repository,
}: {
  fetchFunction: FetchFunction;
  headers: HeadersInit;
  repository: string;
}): Promise<DeploymentArtifact[]> => {
  const artifacts: DeploymentArtifact[] = [];
  let page = 1;
  let totalCount = 0;

  do {
    const response = await requestJson<ArtifactsResponse>({
      fetchFunction,
      headers,
      url: `https://api.github.com/repos/${repository}/actions/artifacts?per_page=100&page=${page}`,
    });

    artifacts.push(...response.artifacts);
    totalCount = response.total_count;
    page += 1;
  } while (artifacts.length < totalCount);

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
  const allArtifacts = await getAllArtifacts({
    fetchFunction,
    headers,
    repository,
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
  workflowFilename,
}: {
  branch: string;
  currentRunId: string;
  fetchFunction?: FetchFunction;
  repository: string;
  summaryPath: string;
  token: string;
  workflowFilename: string;
}): Promise<void> => {
  const parsedRunId = Number(currentRunId);
  if (!Number.isSafeInteger(parsedRunId) || parsedRunId < 1) {
    throw new Error('GITHUB_RUN_ID must be a positive safe integer');
  }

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
