import {
  DocketEntry,
  RawDocketEntry,
} from '@shared/business/entities/DocketEntry';
import {
  CASE_STATUS_TYPES,
  INITIAL_DOCUMENT_TYPES,
  PARTIES_CODES,
  ROLES,
} from '@shared/business/entities/EntityConstants';
import { INTERNAL_FILING_EVENTS } from '@shared/business/entities/docketEntry/internalFilingEvents';
import { WorkItem } from '@shared/business/entities/WorkItem';
import {
  createISODateAtStartOfDayEST,
  createISODateString,
  FORMATS,
  formatNow,
} from '@shared/business/utilities/DateHandler';
import { getUniqueId } from '@shared/sharedAppContext';
import { indexOpenSearchDocketEntries } from '../../../../web-api/elasticsearch/docketEntries/indexOpenSearchDocketEntries';
import { OPENSEARCH_SYNC_ACTIONS } from '@web-api/lambdas/openSearch/openSearchSyncHandler';
import {
  fromKyselyDocketEntry,
  toKyselyNewDocketEntry,
} from '@web-api/persistence/postgres/docketEntries/mapper';
import {
  fromKyselyWorkItem,
  toKyselyNewWorkItem,
} from '@web-api/persistence/postgres/workitems/mapper';
import { MOCK_PETITION } from '@shared/test/mockDocketEntry';
import { docketClerkUser } from '@shared/test/mockUsers';
import { applicationContext } from '@web-api/applicationContext';
import { PutObjectCommand, S3 } from '@aws-sdk/client-s3';
import axios from 'axios';
import fs from 'fs';
import type { CypressTestCaseGroup } from './testCaseFixtures';
import { createCypressTestCaseGroup } from './testCaseFixtures';
import { getCypressPostgresDb } from './getCypressPostgresDb';

// Cypress tasks do not inherit the API process's local S3 credentials.
const cypressS3Client = new S3({
  credentials: {
    accessKeyId: 'S3RVER',
    secretAccessKey: 'S3RVER',
  },
  endpoint: applicationContext.environment.s3Endpoint,
  forcePathStyle: true,
  region: 'us-east-1',
});

const remapDocketNumbers = ({
  sourceDocketNumbers,
  targetDocketNumbers,
  value,
}: {
  sourceDocketNumbers: string[];
  targetDocketNumbers: string[];
  value: string;
}): string =>
  sourceDocketNumbers.reduce((remapped, sourceDocketNumber, index) => {
    const targetDocketNumber = targetDocketNumbers[index];
    if (!targetDocketNumber) {
      throw new Error('Unable to match source and target case groups');
    }
    return remapped.split(sourceDocketNumber).join(targetDocketNumber);
  }, value);

export const cloneCypressTestDocketEntriesToCaseGroup = async ({
  sourceGroup,
  targetGroup,
}: {
  sourceGroup: CypressTestCaseGroup;
  targetGroup: CypressTestCaseGroup;
}): Promise<null> => {
  const sourceDocketNumbers = [
    sourceGroup.leadDocketNumber,
    ...sourceGroup.memberDocketNumbers,
  ];
  const targetDocketNumbers = [
    targetGroup.leadDocketNumber,
    ...targetGroup.memberDocketNumbers,
  ];

  if (sourceDocketNumbers.length !== targetDocketNumbers.length) {
    throw new Error('Source and target case groups must have the same size');
  }

  const dbConnection = await getCypressPostgresDb();
  let indexedEntries: { docketEntryId: string; docketNumber: string }[] = [];

  try {
    await dbConnection.transaction().execute(async transaction => {
      const sourceRows = await transaction
        .selectFrom('dwDocketEntry')
        .selectAll()
        .where('docketNumber', 'in', sourceDocketNumbers)
        .where('eventCode', '!=', INITIAL_DOCUMENT_TYPES.petition.eventCode)
        .execute();
      const sourceEntries = sourceRows.map(row =>
        new DocketEntry(fromKyselyDocketEntry(row), {
          authorizedUser: docketClerkUser,
        })
          .validate()
          .toRawObject(),
      );

      if (sourceEntries.length === 0) {
        throw new Error(
          `No source docket entries found for ${sourceGroup.leadDocketNumber}`,
        );
      }

      const sourceToTargetDocketNumbers = new Map(
        sourceDocketNumbers.map((sourceDocketNumber, index) => {
          const targetDocketNumber = targetDocketNumbers[index];
          if (!targetDocketNumber) {
            throw new Error('Unable to match source and target case groups');
          }
          return [sourceDocketNumber, targetDocketNumber];
        }),
      );
      const docketEntryIds = new Map<string, string>();
      sourceEntries.forEach(({ docketEntryId }) => {
        if (!docketEntryIds.has(docketEntryId)) {
          docketEntryIds.set(docketEntryId, getUniqueId());
        }
      });

      const targetEntries: RawDocketEntry[] = sourceEntries.map(entry => {
        const targetDocketNumber = sourceToTargetDocketNumbers.get(
          entry.docketNumber,
        );
        const docketEntryId = docketEntryIds.get(entry.docketEntryId);

        if (!targetDocketNumber || !docketEntryId) {
          throw new Error(
            `Unable to clone docket entry ${entry.docketEntryId}`,
          );
        }

        const clonedEntry = {
          ...entry,
          docketEntryId,
          docketNumber: targetDocketNumber,
          docketNumbers: entry.docketNumbers
            ? remapDocketNumbers({
                sourceDocketNumbers,
                targetDocketNumbers,
                value: entry.docketNumbers,
              })
            : undefined,
          documentStorageId: entry.documentStorageId,
          multiDocketedOn: entry.multiDocketedOn.map(
            docketNumber =>
              sourceToTargetDocketNumbers.get(docketNumber) ?? docketNumber,
          ),
          originallyFiledDocketNumber:
            sourceToTargetDocketNumbers.get(
              entry.originallyFiledDocketNumber ?? '',
            ) ?? targetGroup.leadDocketNumber,
        };

        return new DocketEntry(clonedEntry, {
          authorizedUser: docketClerkUser,
        })
          .validate()
          .toRawObject();
      });

      const sourceWorkItems = await transaction
        .selectFrom('dwWorkItem')
        .selectAll()
        .where('docketNumber', 'in', sourceDocketNumbers)
        .where('docketEntryId', 'in', [...docketEntryIds.keys()])
        .execute();
      const targetWorkItems = sourceWorkItems.map(sourceWorkItem => {
        const targetDocketNumber = sourceToTargetDocketNumbers.get(
          sourceWorkItem.docketNumber,
        );
        const docketEntryId = docketEntryIds.get(sourceWorkItem.docketEntryId);

        if (!targetDocketNumber || !docketEntryId) {
          throw new Error(
            `Unable to clone work item ${sourceWorkItem.workItemId}`,
          );
        }

        return new WorkItem({
          ...fromKyselyWorkItem(sourceWorkItem).toRawObject(),
          docketEntryId,
          docketNumber: targetDocketNumber,
          workItemId: getUniqueId(),
        })
          .validate()
          .toRawObject();
      });

      await transaction
        .insertInto('dwDocketEntry')
        .values(targetEntries.map(toKyselyNewDocketEntry))
        .execute();

      if (targetWorkItems.length > 0) {
        await transaction
          .insertInto('dwWorkItem')
          .values(targetWorkItems.map(toKyselyNewWorkItem))
          .execute();
      }

      indexedEntries = targetEntries.map(({ docketEntryId, docketNumber }) => ({
        docketEntryId,
        docketNumber,
      }));
    });
  } finally {
    await dbConnection.destroy();
  }

  await indexOpenSearchDocketEntries({
    message: {
      action: OPENSEARCH_SYNC_ACTIONS.UPSERT,
      payload: indexedEntries,
      timestamp: formatNow(FORMATS.ISO),
      type: 'dwDocketEntry',
    },
  });
  await axios.post('http://localhost:9200/_refresh');

  return null;
};

export const createCypressTestMotionResponseCase = async ({
  dateReceived,
  motionType,
}: {
  dateReceived: string;
  motionType: string;
}): Promise<{ docketNumber: string; motionDocketEntryId: string }> => {
  const { leadDocketNumber: docketNumber } = await createCypressTestCaseGroup({
    caseStatus: CASE_STATUS_TYPES.generalDocket,
    includeApwDocument: false,
    numberOfMemberCases: 0,
  });
  const motionEvent = INTERNAL_FILING_EVENTS['Motion'].find(
    event => event.documentType === motionType,
  );

  if (!motionEvent) {
    throw new Error(`Unknown motion document type: ${motionType}`);
  }

  const docketEntryId = getUniqueId();
  const filingDate = createISODateAtStartOfDayEST(
    createISODateString(dateReceived, FORMATS.MMDDYYYY),
  );
  const petitionerName = 'Cypress Test Petitioner';

  await cypressS3Client.send(
    new PutObjectCommand({
      Body: fs.readFileSync('cypress/helpers/file/sample.pdf'),
      Bucket: applicationContext.environment.documentsBucketName,
      ContentType: 'application/pdf',
      Key: docketEntryId,
    }),
  );

  const dbConnection = await getCypressPostgresDb();
  try {
    await dbConnection.transaction().execute(async transaction => {
      const docketEntry = new DocketEntry(
        {
          ...MOCK_PETITION,
          createdAt: filingDate,
          date: filingDate,
          docketEntryId,
          docketNumber,
          documentStorageId: docketEntryId,
          documentTitle: motionEvent.documentTitle,
          documentType: motionEvent.documentType,
          eventCode: motionEvent.eventCode,
          filedBy: petitionerName,
          filedByRole: ROLES.petitioner,
          filers: [],
          filingDate,
          index: 2,
          isFileAttached: true,
          isOnDocketRecord: true,
          isPaper: true,
          numberOfPages: 1,
          originallyFiledDocketNumber: docketNumber,
          pending: false,
          processingStatus: 'complete',
          receivedAt: filingDate,
          scenario: motionEvent.scenario,
          servedAt: filingDate,
          servedParties: [
            { name: petitionerName },
            { name: 'IRS', role: 'irsSuperuser' },
          ],
          servedPartiesCode: PARTIES_CODES.BOTH,
          serviceDate: filingDate,
          userId: docketClerkUser.userId,
        },
        { authorizedUser: docketClerkUser },
      )
        .validate()
        .toRawObject();

      await transaction
        .insertInto('dwDocketEntry')
        .values(toKyselyNewDocketEntry(docketEntry))
        .execute();
    });
  } finally {
    await dbConnection.destroy();
  }

  await indexOpenSearchDocketEntries({
    message: {
      action: OPENSEARCH_SYNC_ACTIONS.UPSERT,
      payload: [{ docketEntryId, docketNumber }],
      timestamp: formatNow(FORMATS.ISO),
      type: 'dwDocketEntry',
    },
  });
  await axios.post('http://localhost:9200/_refresh');

  return { docketNumber, motionDocketEntryId: docketEntryId };
};
