import {
  BUSINESS_TYPES,
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  COUNTRY_TYPES,
  FILING_TYPES_DICT,
  INITIAL_DOCUMENT_TYPES,
  PETITIONS_SECTION,
  PARTY_TYPES,
  PROCEDURE_TYPES_MAP,
  ROLES,
  SERVICE_INDICATOR_TYPES,
} from '@shared/business/entities/EntityConstants';
import type {
  FilingType,
  PartyType,
} from '@shared/business/entities/EntityConstants';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import type { RawDocketEntry } from '@shared/business/entities/DocketEntry';
import type { AuthUser } from '@shared/business/entities/authUser/AuthUser';
import { WorkItem } from '@shared/business/entities/WorkItem';
import { getUniqueId } from '@shared/sharedAppContext';
import { formatNow, FORMATS } from '@shared/business/utilities/DateHandler';
import { applicationContext } from '@web-api/applicationContext';
import { uploadDocument } from '@web-api/persistence/s3/uploadDocument';
import { fromKyselyCase } from '@web-api/persistence/postgres/cases/mapper';
import {
  fromKyselyDocketEntry,
  toKyselyNewDocketEntry,
} from '@web-api/persistence/postgres/docketEntries/mapper';
import { toKyselyNewWorkItem } from '@web-api/persistence/postgres/workitems/mapper';
import { toKyselyNewUserOnCase } from '@web-api/persistence/postgres/cases/userOnCase/mapper';
import { indexOpenSearchCases } from '../../../../web-api/elasticsearch/cases/indexOpenSearchCases';
import { indexOpenSearchDocketEntries } from '../../../../web-api/elasticsearch/docketEntries/indexOpenSearchDocketEntries';
import { OPENSEARCH_SYNC_ACTIONS } from '@web-api/lambdas/openSearch/openSearchSyncHandler';
import { efcmsCaseIndex } from '../../../../web-api/elasticsearch/efcms-case-mappings';
import { efcmsDocketEntryIndex } from '../../../../web-api/elasticsearch/efcms-docket-entry-mappings';
import { getSearchClient } from '@web-api/persistence/elasticsearch/searchClient/getSearchClient';
import { getCypressEnv } from 'cypress/helpers/env/cypressEnvironment';
import axios from 'axios';
import fs from 'fs';
import { getCypressPostgresDb } from './getCypressPostgresDb';
import { PutObjectCommand, S3 } from '@aws-sdk/client-s3';
import { createCypressTestCaseGroup } from './testCaseFixtures';
import { MOCK_PETITION } from '@shared/test/mockDocketEntry';

const localS3Client = new S3({
  credentials: {
    accessKeyId: 'S3RVER',
    secretAccessKey: 'S3RVER',
  },
  endpoint: applicationContext.environment.s3Endpoint,
  forcePathStyle: true,
  region: 'us-east-1',
});

const uploadCypressDocument = async ({
  key,
  pdfData,
}: {
  key: string;
  pdfData: Buffer;
}): Promise<void> => {
  if (getCypressEnv().isLocal) {
    await localS3Client.send(
      new PutObjectCommand({
        Body: pdfData,
        Bucket: applicationContext.environment.documentsBucketName,
        ContentType: 'application/pdf',
        Key: key,
      }),
    );
    return;
  }

  await uploadDocument({ applicationContext, key, pdfData });
};

export type ElectronicCaseVariant =
  | 'individual'
  | 'deceasedSpouse'
  | 'spouse'
  | 'spouseDifferentAddress'
  | 'business';

export type CypressElectronicCaseOptions = {
  filerEmail: string;
  primaryFilerName: string;
  preferredTrialCity: string;
  secondaryFilerName?: string;
  variant: ElectronicCaseVariant;
};

const getFilingType = (
  role: string,
  variant: ElectronicCaseVariant,
): FilingType => {
  if (role !== ROLES.petitioner && role !== ROLES.privatePractitioner) {
    throw new Error(
      `Electronic case fixtures require a petitioner or private practitioner, received ${role}`,
    );
  }

  if (variant === 'business') {
    return FILING_TYPES_DICT.BUSINESS;
  }

  if (
    variant === 'deceasedSpouse' ||
    variant === 'spouse' ||
    variant === 'spouseDifferentAddress'
  ) {
    return role === ROLES.petitioner
      ? FILING_TYPES_DICT.MYSELF_AND_SPOUSE
      : FILING_TYPES_DICT.PETITIONER_SPOUSE;
  }

  return role === ROLES.petitioner
    ? FILING_TYPES_DICT.MYSELF
    : FILING_TYPES_DICT.PETITIONER;
};

const getPartyType = (variant: ElectronicCaseVariant): PartyType => {
  switch (variant) {
    case 'business':
      return BUSINESS_TYPES.corporation;
    case 'deceasedSpouse':
      return PARTY_TYPES.petitionerDeceasedSpouse;
    case 'spouse':
    case 'spouseDifferentAddress':
      return PARTY_TYPES.petitionerSpouse;
    case 'individual':
      return PARTY_TYPES.petitioner;
  }
};

const getSecondaryContact = ({
  secondaryFilerName,
  variant,
}: {
  secondaryFilerName?: string;
  variant: ElectronicCaseVariant;
}): Record<string, string> | undefined => {
  if (
    variant !== 'deceasedSpouse' &&
    variant !== 'spouse' &&
    variant !== 'spouseDifferentAddress'
  ) {
    return undefined;
  }

  if (!secondaryFilerName) {
    throw new Error(`A secondary filer name is required for ${variant} cases`);
  }

  const isDifferentAddress = variant === 'spouseDifferentAddress';

  return {
    address1: isDifferentAddress ? '222 North East St.' : '111 South West St.',
    city: isDifferentAddress ? 'Richmond' : 'Orlando',
    countryType: COUNTRY_TYPES.DOMESTIC,
    ...(variant === 'deceasedSpouse' ? { inCareOf: 'in care of' } : {}),
    name: secondaryFilerName,
    phone: '1111111111',
    postalCode: isDifferentAddress ? '23456' : '12345',
    state: isDifferentAddress ? 'VA' : 'AL',
  };
};

const refreshCypressCaseIndexes = async (): Promise<void> => {
  if (getCypressEnv().isLocal) {
    await axios.post('http://localhost:9200/_refresh');
    return;
  }

  await getSearchClient().indices.refresh({
    index: [efcmsCaseIndex, efcmsDocketEntryIndex],
  });
};

export const createCypressElectronicCase = async ({
  filerEmail,
  primaryFilerName,
  preferredTrialCity,
  secondaryFilerName,
  variant,
}: CypressElectronicCaseOptions): Promise<string> => {
  const dbConnection = await getCypressPostgresDb();
  let user: AuthUser | undefined;

  try {
    const userRecord = await dbConnection
      .selectFrom('dwUser')
      .select(['email', 'name', 'role', 'userId'])
      .where('email', '=', filerEmail)
      .executeTakeFirst();

    if (userRecord?.email) {
      user = {
        email: userRecord.email,
        name: userRecord.name,
        role: userRecord.role,
        userId: userRecord.userId,
      };
    }
  } finally {
    await dbConnection.destroy();
  }

  if (!user) {
    throw new Error(`Unable to find test filer ${filerEmail}`);
  }

  if (
    user.role !== ROLES.petitioner &&
    user.role !== ROLES.privatePractitioner
  ) {
    throw new Error(
      `Electronic case fixtures require a petitioner or private practitioner, received ${user.role}`,
    );
  }

  const isBusiness = variant === 'business';
  const caseType = CASE_TYPES_MAP.deficiency;
  const petitionFileId = getUniqueId();
  const stinFileId = getUniqueId();
  const attachmentToPetitionFileId = getUniqueId();
  const corporateDisclosureFileId = isBusiness ? getUniqueId() : undefined;
  const documentIds = [
    petitionFileId,
    stinFileId,
    attachmentToPetitionFileId,
    ...(corporateDisclosureFileId ? [corporateDisclosureFileId] : []),
  ];
  const samplePdf = fs.readFileSync('cypress/helpers/file/sample.pdf');

  await Promise.all(
    documentIds.map(key =>
      uploadCypressDocument({
        key,
        pdfData: samplePdf,
      }),
    ),
  );

  return createElectronicCaseDirectly({
    attachmentToPetitionFileId,
    caseType,
    corporateDisclosureFileId,
    filerEmail,
    petitionFileId,
    primaryFilerName,
    preferredTrialCity,
    secondaryFilerName,
    stinFileId,
    user,
    variant,
  });
};

const createElectronicCaseDirectly = async ({
  attachmentToPetitionFileId,
  caseType,
  corporateDisclosureFileId,
  filerEmail,
  petitionFileId,
  primaryFilerName,
  preferredTrialCity,
  secondaryFilerName,
  stinFileId,
  user,
  variant,
}: {
  attachmentToPetitionFileId: string;
  caseType: string;
  corporateDisclosureFileId?: string;
  filerEmail: string;
  petitionFileId: string;
  primaryFilerName: string;
  preferredTrialCity: string;
  secondaryFilerName?: string;
  stinFileId: string;
  user: AuthUser;
  variant: ElectronicCaseVariant;
}): Promise<string> => {
  const secondaryContact = getSecondaryContact({
    secondaryFilerName,
    variant,
  });
  const secondaryAddress = secondaryContact
    ? {
        address1: secondaryContact.address1,
        city: secondaryContact.city,
        countryType: secondaryContact.countryType,
        inCareOf: secondaryContact.inCareOf,
        phone: secondaryContact.phone,
        postalCode: secondaryContact.postalCode,
        state: secondaryContact.state,
      }
    : undefined;
  const isBusiness = variant === 'business';
  const isPetitioner = user.role === ROLES.petitioner;
  const { leadDocketNumber: docketNumber } = await createCypressTestCaseGroup({
    additionalPetitionerAddress: secondaryAddress,
    additionalPetitionerNames: secondaryFilerName
      ? [secondaryFilerName]
      : undefined,
    additionalPetitionerServiceIndicator: SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
    associatePetitionerWithUser: isPetitioner,
    caseStatus: CASE_STATUS_TYPES.new,
    caseType,
    filingType: getFilingType(user.role, variant),
    isPaper: false,
    petitionerAddress: {
      address1: isBusiness ? 'Some Random Street' : '111 South West St.',
      city: isBusiness ? 'Boulder' : 'Orlando',
      countryType: COUNTRY_TYPES.DOMESTIC,
      placeOfLegalResidence: 'Alabama',
      phone: isBusiness ? '123456789' : '1111111111',
      postalCode: '12345',
      state: isBusiness ? 'CO' : 'AL',
    },
    petitionerEmail: isPetitioner ? filerEmail : null,
    petitionerName: primaryFilerName,
    petitionerServiceIndicator: SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
    partyType: getPartyType(variant),
    petitionServed: false,
    procedureType: PROCEDURE_TYPES_MAP.regular,
    trialLocation: preferredTrialCity,
  });

  const dbConnection = await getCypressPostgresDb();
  let indexedEntries: { docketEntryId: string; docketNumber: string }[] = [];

  try {
    await dbConnection.transaction().execute(async transaction => {
      const caseRow = await transaction
        .selectFrom('dwCase')
        .selectAll()
        .where('docketNumber', '=', docketNumber)
        .executeTakeFirst();
      if (!caseRow) {
        throw new Error(`Unable to find electronic case ${docketNumber}`);
      }

      const rawCase = fromKyselyCase(caseRow);
      const [primaryPetitioner, secondaryPetitioner] = rawCase.petitioners;
      if (!primaryPetitioner) {
        throw new Error(`Electronic case ${docketNumber} has no petitioner`);
      }

      const petitionRow = await transaction
        .selectFrom('dwDocketEntry')
        .selectAll()
        .where('docketNumber', '=', docketNumber)
        .where('eventCode', '=', INITIAL_DOCUMENT_TYPES.petition.eventCode)
        .executeTakeFirst();
      if (!petitionRow) {
        throw new Error(`Electronic case ${docketNumber} has no petition`);
      }

      const { petitioners } = rawCase;
      const filers = petitioners.map(({ contactId }) => contactId);
      const petition = new DocketEntry(
        {
          ...fromKyselyDocketEntry(petitionRow),
          contactPrimary: primaryPetitioner,
          contactSecondary: secondaryPetitioner,
          documentStorageId: petitionFileId,
          filers,
          filingDate: rawCase.createdAt,
          index: 1,
          isFileAttached: true,
          isOnDocketRecord: true,
          isPaper: false,
          originallyFiledDocketNumber: docketNumber,
          processingStatus: 'complete',
          redactionAcknowledgement: true,
          userId: user.userId,
        },
        { authorizedUser: user, petitioners },
      );
      petition.setFiledBy(user);
      const petitionEntry = petition.validate().toRawObject();

      const createInitialEntry = ({
        documentTitle,
        documentType,
        docketEntryId,
        eventCode,
        index,
        isFileAttached,
        isPetitionerDocument,
        isOnDocketRecord,
        redactionAcknowledgement,
        caseType: initialCaseType,
      }: {
        documentTitle: string;
        documentType: string;
        docketEntryId: string;
        eventCode: string;
        index: number;
        isFileAttached: boolean;
        isPetitionerDocument: boolean;
        isOnDocketRecord: boolean;
        redactionAcknowledgement?: boolean;
        caseType?: string;
      }): RawDocketEntry => {
        const entry = new DocketEntry(
          {
            ...MOCK_PETITION,
            ...(isPetitionerDocument
              ? {
                  contactPrimary: primaryPetitioner,
                  contactSecondary: secondaryPetitioner,
                  filers,
                }
              : {}),
            caseType: initialCaseType,
            createdAt: rawCase.createdAt,
            docketEntryId,
            docketNumber,
            documentStorageId: isFileAttached ? docketEntryId : undefined,
            documentTitle,
            documentType,
            eventCode,
            filingDate: rawCase.createdAt,
            index,
            isFileAttached,
            isOnDocketRecord,
            isPaper: false,
            originallyFiledDocketNumber: docketNumber,
            processingStatus: 'complete',
            redactionAcknowledgement,
            receivedAt: rawCase.createdAt,
            userId: user.userId,
          },
          { authorizedUser: user, petitioners },
        );
        entry.setFiledBy(user);
        return entry.validate().toRawObject();
      };

      const initialEntries = [
        createInitialEntry({
          documentTitle: INITIAL_DOCUMENT_TYPES.stin.documentType,
          documentType: INITIAL_DOCUMENT_TYPES.stin.documentType,
          docketEntryId: stinFileId,
          eventCode: INITIAL_DOCUMENT_TYPES.stin.eventCode,
          index: 0,
          isFileAttached: true,
          isPetitionerDocument: true,
          isOnDocketRecord: false,
        }),
        createInitialEntry({
          documentTitle:
            INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentTitle,
          documentType:
            INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
          docketEntryId: attachmentToPetitionFileId,
          eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
          index: 2,
          isFileAttached: true,
          isPetitionerDocument: true,
          isOnDocketRecord: true,
          redactionAcknowledgement: true,
          caseType,
        }),
        createInitialEntry({
          documentTitle: `Request for Place of Trial at ${preferredTrialCity}`,
          documentType:
            INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.documentType,
          docketEntryId: getUniqueId(),
          eventCode: INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.eventCode,
          index: 3,
          isFileAttached: false,
          isPetitionerDocument: false,
          isOnDocketRecord: true,
        }),
        ...(corporateDisclosureFileId
          ? [
              createInitialEntry({
                documentTitle:
                  INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentTitle,
                documentType:
                  INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
                docketEntryId: corporateDisclosureFileId,
                eventCode: INITIAL_DOCUMENT_TYPES.corporateDisclosure.eventCode,
                index: 4,
                isFileAttached: true,
                isPetitionerDocument: true,
                isOnDocketRecord: true,
              }),
            ]
          : []),
      ];

      await transaction
        .updateTable('dwDocketEntry')
        .set(toKyselyNewDocketEntry(petitionEntry))
        .where('docketEntryId', '=', petitionEntry.docketEntryId)
        .execute();
      await transaction
        .insertInto('dwDocketEntry')
        .values(initialEntries.map(toKyselyNewDocketEntry))
        .execute();

      const workItem = new WorkItem({
        assigneeId: null,
        assigneeName: null,
        docketEntryId: petitionEntry.docketEntryId,
        docketNumber,
        section: PETITIONS_SECTION,
        sentBy: user.name,
        sentByUserId: user.userId,
      })
        .validate()
        .toRawObject();
      await transaction
        .insertInto('dwWorkItem')
        .values(toKyselyNewWorkItem(workItem))
        .execute();

      if (user.role === ROLES.privatePractitioner) {
        await transaction
          .insertInto('dwUserOnCase')
          .values(
            toKyselyNewUserOnCase({
              actingAsRole: ROLES.privatePractitioner,
              docketNumber,
              representing: filers,
              serviceIndicator: SERVICE_INDICATOR_TYPES.SI_ELECTRONIC,
              userId: user.userId,
            }),
          )
          .execute();
      }

      indexedEntries = [petitionEntry, ...initialEntries].map(
        ({ docketEntryId }) => ({ docketEntryId, docketNumber }),
      );
    });
  } finally {
    await dbConnection.destroy();
  }

  const timestamp = formatNow(FORMATS.ISO);
  await indexOpenSearchCases({
    message: {
      action: OPENSEARCH_SYNC_ACTIONS.UPSERT,
      payload: [docketNumber],
      timestamp,
      type: 'dwCase',
    },
  });
  await indexOpenSearchDocketEntries({
    message: {
      action: OPENSEARCH_SYNC_ACTIONS.UPSERT,
      payload: indexedEntries,
      timestamp,
      type: 'dwDocketEntry',
    },
  });
  await refreshCypressCaseIndexes();

  return docketNumber;
};
