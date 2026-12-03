import { findUnauthorizedPublicFields } from '@shared/business/utilities/publicDataValidation';
import type {
  UnauthorizedPublicFieldFinding,
  UnauthorizedPublicFieldFindingCore,
} from '@shared/business/utilities/publicDataValidation';
import { getHeaderValue } from '@shared/utils/headers';
import { Case } from '@shared/business/entities/cases/Case';

export type CapturedNetworkPayload = {
  url: string;
  method: string;
  statusCode?: number;
  requestBody?: unknown;
  responseBody?: unknown;
  requestHeaders?: Record<string, unknown>;
  responseHeaders?: Record<string, unknown>;
};

export type UnauthorizedFieldFinding = UnauthorizedPublicFieldFindingCore & {
  url: string;
  method: string;
  location: 'responseBody';
};

export type PublicDataValidationResult = {
  passed: boolean;
  findings: UnauthorizedFieldFinding[];
};

const NON_API_ASSET_PATH_REGEX =
  /\.(?:avif|bmp|css|eot|gif|ico|jpe?g|js|map|otf|png|svg|ttf|webp|woff2?)$/i;

const PUBLIC_CASE_PATH_REGEX =
  /^(?:https?:\/\/[^/]+)?\/public-api\/cases\/([^/?#]+)(?:\/docket-entries)?$/i;

function shouldValidateJsonBody(args: {
  body: unknown;
  headers: Record<string, unknown> | undefined;
  shouldRejectAssetUrls: boolean;
  statusCode?: number;
  url: string;
}): boolean {
  if (args.body === undefined) {
    return false;
  }

  if (
    args.statusCode !== undefined &&
    (args.statusCode < 200 || args.statusCode >= 300) &&
    (typeof args.body !== 'object' || args.body === null)
  ) {
    return false;
  }

  if (args.shouldRejectAssetUrls && NON_API_ASSET_PATH_REGEX.test(args.url)) {
    return false;
  }

  const contentType = getHeaderValue(args.headers, 'content-type');
  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    return false;
  }

  return true;
}

function isPublicApiUrl(url: string): boolean {
  const parsedUrl = new URL(url, 'http://localhost');
  const isPublicApiHost =
    /^public-api(?:-[a-z0-9-]+)?\./i.test(parsedUrl.hostname) ||
    /^(?:localhost|127\.0\.0\.1):4001$/i.test(parsedUrl.host);

  return parsedUrl.pathname.startsWith('/public-api/') || isPublicApiHost;
}

export function assertCorrectNetworkData(
  payloads: CapturedNetworkPayload[],
): PublicDataValidationResult {
  const findings: UnauthorizedFieldFinding[] = [];

  for (const payload of payloads) {
    if (!isPublicApiUrl(payload.url)) {
      continue;
    }

    if (payload.method.toUpperCase() === 'HEAD') {
      continue;
    }

    const notFoundResponseHandled = validatePublicCaseNotFoundResponse(
      payload,
      findings,
    );

    if (
      !notFoundResponseHandled &&
      shouldValidateJsonBody({
        body: payload.responseBody,
        headers: payload.responseHeaders,
        shouldRejectAssetUrls: true,
        statusCode: payload.statusCode,
        url: payload.url,
      })
    ) {
      appendFindingsForBody({
        body: payload.responseBody,
        findings,
        method: payload.method,
        url: payload.url,
      });
    }
  }

  return {
    passed: findings.length === 0,
    findings,
  };
}

function validatePublicCaseNotFoundResponse(
  payload: CapturedNetworkPayload,
  findings: UnauthorizedFieldFinding[],
): boolean {
  const expectedMessage = getExpectedPublicCaseNotFoundMessage(payload);
  if (!expectedMessage) {
    return false;
  }

  if (payload.responseBody === expectedMessage) {
    return true;
  }

  if (
    typeof payload.responseBody === 'object' &&
    payload.responseBody !== null &&
    shouldValidateJsonBody({
      body: payload.responseBody,
      headers: payload.responseHeaders,
      shouldRejectAssetUrls: true,
      url: payload.url,
    })
  ) {
    appendFindingsForBody({
      body: payload.responseBody,
      findings,
      method: payload.method,
      url: payload.url,
    });
  }

  findings.push({
    fieldName: 'responseBody',
    location: 'responseBody',
    matchPreview: '[invalid]',
    method: payload.method,
    url: payload.url,
  });

  return true;
}

function getExpectedPublicCaseNotFoundMessage(
  payload: CapturedNetworkPayload,
): string | undefined {
  if (payload.method.toUpperCase() !== 'GET' || payload.statusCode !== 404) {
    return undefined;
  }

  const path = payload.url.split(/[?#]/, 1)[0];
  const match = path.match(PUBLIC_CASE_PATH_REGEX);
  if (!match) {
    return undefined;
  }

  return `Case ${Case.formatDocketNumber(match[1])} was not found.`;
}

function appendFindingsForBody(args: {
  body: unknown;
  findings: UnauthorizedFieldFinding[];
  method: string;
  url: string;
}): void {
  const relevantFindings: UnauthorizedPublicFieldFinding[] =
    findUnauthorizedPublicFields({
      data: args.body,
      method: args.method,
      url: args.url,
    }).filter(finding => finding.type !== 'not_validated');

  args.findings.push(
    ...relevantFindings.map((finding): UnauthorizedFieldFinding => ({
      entityName: finding.entityName,
      fieldName: finding.fieldName,
      matchPreview: finding.matchPreview,
      url: args.url,
      method: args.method,
      location: 'responseBody',
    })),
  );
}
