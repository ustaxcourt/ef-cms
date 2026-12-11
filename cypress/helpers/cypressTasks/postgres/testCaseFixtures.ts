import { randomInt } from 'node:crypto';
import axios from 'axios';
import { Case } from '@shared/business/entities/cases/Case';
import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  CHIEF_JUDGE,
  CONTACT_TYPES,
  FILING_TYPES_DICT,
  INITIAL_DOCUMENT_TYPES,
  PAYMENT_STATUS,
  PARTY_TYPES,
  PROCEDURE_TYPES_MAP,
  ROLES,
  SERVICE_INDICATOR_TYPES,
} from '@shared/business/entities/EntityConstants';
import type {
  CaseStatus,
  CaseType,
  FilingType,
  PartyType,
  ProcedureType,
} from '@shared/business/entities/EntityConstants';
import { DocketEntry } from '@shared/business/entities/DocketEntry';
import {
  FORMATS,
  formatDateString,
  formatNow,
} from '@shared/business/utilities/DateHandler';
import { getUniqueId } from '@shared/sharedAppContext';
import { MOCK_CASE } from '@shared/test/mockCase';
import { docketClerkUser } from '@shared/test/mockUsers';
import { MOCK_PETITION } from '@shared/test/mockDocketEntry';
import { toKyselyNewCase } from '@web-api/persistence/postgres/cases/mapper';
import { toKyselyNewDocketEntry } from '@web-api/persistence/postgres/docketEntries/mapper';
import type { Database } from '@web-api/persistence/postgres/database-schema';
import { getCypressPostgresDb } from './getCypressPostgresDb';
import type { Transaction } from 'kysely';
import { indexOpenSearchCases } from '../../../../web-api/elasticsearch/cases/indexOpenSearchCases';
import { efcmsCaseIndex } from '../../../../web-api/elasticsearch/efcms-case-mappings';
import { efcmsDocketEntryIndex } from '../../../../web-api/elasticsearch/efcms-docket-entry-mappings';
import { getSearchClient } from '@web-api/persistence/elasticsearch/searchClient/getSearchClient';
import { TrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { getCypressEnv } from 'cypress/helpers/env/cypressEnvironment';
import {
  fromKyselyTrialSession,
  toKyselyNewTrialSessionCase,
} from '@web-api/persistence/postgres/trialSessions/mapper';

export type CypressTestCaseGroupOptions = {
  caseStatus?: CaseStatus;
  includeInitialCaseStatusHistory?: boolean;
  leadCaseJudge?: string;
  memberCaseJudge?: string;
  numberOfMemberCases?: number;
  includeApwDocument?: boolean;
  includeStatistics?: boolean;
  petitionerEmail?: string | null;
  associatePetitionerWithUser?: boolean;
  trialSessionId?: string;
  additionalPetitionerNames?: string[];
  petitionerNames?: string[];
  petitionerName?: string;
  petitionerAddress?: Partial<{
    address1: string;
    city: string;
    countryType: string;
    inCareOf: string;
    placeOfLegalResidence: string;
    phone: string;
    postalCode: string;
    state: string;
  }>;
  additionalPetitionerAddress?: Partial<{
    address1: string;
    city: string;
    countryType: string;
    inCareOf: string;
    placeOfLegalResidence: string;
    phone: string;
    postalCode: string;
    state: string;
  }>;
  caseCaptions?: string[];
  filingType?: FilingType;
  partyType?: PartyType;
  procedureType?: ProcedureType;
  caseType?: CaseType;
  hasVerifiedIrsNotice?: boolean;
  remoteTrialGranted?: boolean;
  remoteTrialGrantedDate?: string;
  isPaper?: boolean;
  petitionerServiceIndicator?: (typeof SERVICE_INDICATOR_TYPES)[keyof typeof SERVICE_INDICATOR_TYPES];
  additionalPetitionerServiceIndicator?: (typeof SERVICE_INDICATOR_TYPES)[keyof typeof SERVICE_INDICATOR_TYPES];
  additionalPetitionerEmail?: string | null;
  petitionServed?: boolean;
  receivedAt?: string;
  yearReceived?: string;
  leadYearReceived?: string;
  memberYearReceived?: string;
  trialLocation?: string;
};

export type CypressTestCaseGroup = {
  leadDocketNumber: string;
  memberDocketNumbers: string[];
};

const MAX_CASES_PER_GROUP = 10;

const validateYearReceived = (
  optionName: string,
  year: string | undefined,
): void => {
  if (year && !/^\d{4}$/.test(year)) {
    throw new Error(`${optionName} must be a four-digit year: ${year}`);
  }
};

const getCaseYearReceived = ({
  index,
  leadYearReceived,
  memberYearReceived,
  yearReceived,
}: {
  index: number;
  leadYearReceived?: string;
  memberYearReceived?: string;
  yearReceived?: string;
}): string | undefined =>
  index === 0
    ? (leadYearReceived ?? yearReceived)
    : (memberYearReceived ?? yearReceived);

const getPetitionerUser = async (
  transaction: Transaction<Database>,
  associatePetitionerWithUser: boolean,
  petitionerEmail: string | null,
): Promise<{ userId: string } | undefined> => {
  if (!associatePetitionerWithUser) {
    return undefined;
  }

  if (!petitionerEmail) {
    throw new Error(`Unable to find test petitioner user ${petitionerEmail}`);
  }

  const petitionerUser = await transaction
    .selectFrom('dwUser')
    .select('userId')
    .where('email', '=', petitionerEmail)
    .executeTakeFirst();

  if (!petitionerUser) {
    throw new Error(`Unable to find test petitioner user ${petitionerEmail}`);
  }

  return petitionerUser;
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

const getCaseStatusHistory = (
  caseStatus: CaseStatus,
  caseReceivedAt: string,
  now: string,
  includeInitialCaseStatusHistory: boolean,
): {
  date: string;
  updatedCaseStatus: CaseStatus;
  changedBy: string;
}[] => {
  if (!includeInitialCaseStatusHistory) {
    return [
      {
        date: caseReceivedAt,
        updatedCaseStatus: caseStatus,
        changedBy: 'Cypress',
      },
    ];
  }

  const history: {
    date: string;
    updatedCaseStatus: CaseStatus;
    changedBy: string;
  }[] = [
    {
      date: caseReceivedAt,
      updatedCaseStatus: CASE_STATUS_TYPES.new,
      changedBy: 'Cypress',
    },
  ];

  if (caseStatus !== CASE_STATUS_TYPES.new) {
    history.push({
      date: caseReceivedAt,
      updatedCaseStatus: CASE_STATUS_TYPES.generalDocket,
      changedBy: 'Cypress',
    });
  }

  if (
    caseStatus !== CASE_STATUS_TYPES.new &&
    caseStatus !== CASE_STATUS_TYPES.generalDocket
  ) {
    history.push({
      date: now,
      updatedCaseStatus: caseStatus,
      changedBy: 'Cypress',
    });
  }

  return history;
};

const getUniqueDocketNumber = async (
  transaction: Transaction<Database>,
  reservedDocketNumbers: Set<string>,
  year = formatNow(FORMATS.YEAR).slice(-2),
): Promise<string> => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const docketNumber = `${randomInt(100, 100000)}-${year}`;
    const existingCase = await transaction
      .selectFrom('dwCase')
      .select('docketNumber')
      .where('docketNumber', '=', docketNumber)
      .executeTakeFirst();

    if (!existingCase && !reservedDocketNumbers.has(docketNumber)) {
      reservedDocketNumbers.add(docketNumber);
      return docketNumber;
    }
  }

  throw new Error('Unable to allocate a unique Cypress test docket number');
};

export const createCypressTestCaseGroup = async ({
  caseStatus = CASE_STATUS_TYPES.generalDocketReadyForTrial,
  includeInitialCaseStatusHistory = false,
  leadCaseJudge,
  memberCaseJudge,
  numberOfMemberCases = 1,
  includeApwDocument = false,
  includeStatistics = true,
  petitionerEmail = 'petitioner@example.com',
  associatePetitionerWithUser = false,
  trialSessionId,
  additionalPetitionerNames,
  petitionerName = 'Cypress Test Petitioner',
  petitionerAddress,
  additionalPetitionerAddress,
  petitionerNames,
  caseCaptions,
  filingType = FILING_TYPES_DICT.MYSELF,
  partyType,
  procedureType = PROCEDURE_TYPES_MAP.regular,
  caseType = CASE_TYPES_MAP.cdp,
  hasVerifiedIrsNotice = true,
  remoteTrialGranted,
  remoteTrialGrantedDate,
  isPaper = true,
  petitionerServiceIndicator = SERVICE_INDICATOR_TYPES.SI_PAPER,
  additionalPetitionerServiceIndicator = SERVICE_INDICATOR_TYPES.SI_PAPER,
  additionalPetitionerEmail,
  petitionServed = true,
  receivedAt,
  yearReceived,
  leadYearReceived,
  memberYearReceived,
  trialLocation = 'Birmingham, Alabama',
}: CypressTestCaseGroupOptions = {}): Promise<CypressTestCaseGroup> => {
  if (
    !Number.isInteger(numberOfMemberCases) ||
    numberOfMemberCases < 0 ||
    numberOfMemberCases > MAX_CASES_PER_GROUP
  ) {
    throw new Error(
      `numberOfMemberCases must be an integer between 0 and ${MAX_CASES_PER_GROUP}`,
    );
  }

  if (petitionerNames && petitionerNames.length !== numberOfMemberCases + 1) {
    throw new Error(
      'petitionerNames must have one name for the lead case and each member case',
    );
  }

  if (caseCaptions && caseCaptions.length !== numberOfMemberCases + 1) {
    throw new Error(
      'caseCaptions must have one caption for the lead case and each member case',
    );
  }

  validateYearReceived('yearReceived', yearReceived);
  validateYearReceived('leadYearReceived', leadYearReceived);
  validateYearReceived('memberYearReceived', memberYearReceived);
  const dbConnection = await getCypressPostgresDb();
  const now = formatNow(FORMATS.ISO);
  const getCaseReceivedAt = (index: number): string => {
    const caseYearReceived = getCaseYearReceived({
      index,
      leadYearReceived,
      memberYearReceived,
      yearReceived,
    });

    return (
      receivedAt ??
      (caseYearReceived ? `${caseYearReceived}-01-02T05:00:00.000Z` : now)
    );
  };
  let group: CypressTestCaseGroup | undefined;

  try {
    group = await dbConnection.transaction().execute(async transaction => {
      const trialSessionRecord = trialSessionId
        ? await transaction
            .selectFrom('dwTrialSession')
            .selectAll()
            .where('trialSessionId', '=', trialSessionId)
            .executeTakeFirst()
        : undefined;

      if (trialSessionId && !trialSessionRecord) {
        throw new Error(`Unable to find test trial session ${trialSessionId}`);
      }

      const trialSessionEntity = trialSessionRecord
        ? new TrialSession(fromKyselyTrialSession(trialSessionRecord, [], []))
        : undefined;
      const petitionerUser = await getPetitionerUser(
        transaction,
        associatePetitionerWithUser,
        petitionerEmail,
      );

      const reservedDocketNumbers = new Set<string>();
      const candidateDocketNumbers: string[] = [];
      for (let index = 0; index <= numberOfMemberCases; index += 1) {
        candidateDocketNumbers.push(
          await getUniqueDocketNumber(
            transaction,
            reservedDocketNumbers,
            getCaseReceivedAt(index).slice(2, 4),
          ),
        );
      }

      const docketNumbers = candidateDocketNumbers
        .map(docketNumber => ({
          docketNumber,
          sortableDocketNumber: Case.getSortableDocketNumber(docketNumber),
        }))
        .sort((first, second) => {
          if (
            first.sortableDocketNumber === undefined ||
            second.sortableDocketNumber === undefined
          ) {
            throw new Error('Unable to sort test docket numbers');
          }

          return first.sortableDocketNumber - second.sortableDocketNumber;
        })
        .map(({ docketNumber }) => docketNumber);
      const createdDocketNumbers: string[] = [];
      const getJudgeUserId = async (
        judgeName: string | undefined,
      ): Promise<string | undefined> => {
        if (!judgeName || judgeName === CHIEF_JUDGE) {
          return undefined;
        }

        const judge = await transaction
          .selectFrom('dwUser')
          .select('userId')
          .where('name', '=', judgeName)
          .executeTakeFirst();

        if (!judge) {
          throw new Error(`Unable to find test judge ${judgeName}`);
        }

        return judge.userId;
      };
      const leadCaseJudgeId = await getJudgeUserId(leadCaseJudge);
      const memberCaseJudgeId = await getJudgeUserId(memberCaseJudge);

      for (let index = 0; index < docketNumbers.length; index += 1) {
        const docketNumber = docketNumbers[index];
        if (!docketNumber) {
          throw new Error('Unable to allocate a test case docket number');
        }
        const caseYearReceived = getCaseYearReceived({
          index,
          leadYearReceived,
          memberYearReceived,
          yearReceived,
        });
        const caseReceivedAt = getCaseReceivedAt(index);
        const casePetitionerName = petitionerNames?.[index] ?? petitionerName;
        const contactId = petitionerUser?.userId ?? getUniqueId();
        const docketEntryId = getUniqueId();
        const docketEntries: RawDocketEntry[] = [
          {
            ...MOCK_PETITION,
            createdAt: caseReceivedAt,
            docketEntryId,
            docketNumber,
            documentStorageId: docketEntryId,
            filedBy: casePetitionerName,
            filers: [casePetitionerName],
            filingDate: caseReceivedAt,
            isFileAttached: false,
            isPaper,
            originallyFiledDocketNumber: docketNumber,
            receivedAt: caseReceivedAt,
            serviceDate: caseReceivedAt,
            servedAt: caseReceivedAt,
          },
        ];
        if (includeApwDocument) {
          const apwDocketEntryId = getUniqueId();
          docketEntries.push({
            ...MOCK_PETITION,
            createdAt: caseReceivedAt,
            docketEntryId: apwDocketEntryId,
            docketNumber,
            documentStorageId: apwDocketEntryId,
            documentTitle:
              INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee
                .documentTitle,
            documentType:
              INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee
                .documentType,
            eventCode:
              INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee.eventCode,
            filedBy: casePetitionerName,
            filers: [casePetitionerName],
            filingDate: caseReceivedAt,
            index: 2,
            isFileAttached: false,
            isOnDocketRecord: true,
            isPaper,
            originallyFiledDocketNumber: docketNumber,
            receivedAt: caseReceivedAt,
            servedAt: caseReceivedAt,
            serviceDate: caseReceivedAt,
            servedParties: [
              { name: casePetitionerName },
              { name: 'IRS', role: 'irsSuperuser' },
            ],
            servedPartiesCode: 'R',
            pending: true,
          });
        }
        const basePetitioner = MOCK_CASE.petitioners[0];

        if (!basePetitioner) {
          throw new Error('The Cypress case fixture has no petitioner');
        }

        const petitioner = {
          ...basePetitioner,
          ...petitionerAddress,
          contactId,
          email: petitionerEmail ?? undefined,
          name: casePetitionerName,
          serviceIndicator: petitionerServiceIndicator,
        };
        const additionalPartyEmail =
          additionalPetitionerEmail === undefined
            ? (petitionerEmail ?? undefined)
            : (additionalPetitionerEmail ?? undefined);
        const additionalPetitioners = (additionalPetitionerNames ?? []).map(
          name => ({
            ...basePetitioner,
            ...additionalPetitionerAddress,
            contactId: getUniqueId(),
            contactType: CONTACT_TYPES.secondary,
            email: additionalPartyEmail,
            name,
            serviceIndicator: additionalPetitionerServiceIndicator,
          }),
        );
        const petition = docketEntries[0];
        if (!petition) {
          throw new Error('Unable to create the test petition docket entry');
        }
        docketEntries[0] = {
          ...petition,
          filers: petitionServed
            ? [
                petitioner.contactId,
                ...additionalPetitioners.map(({ contactId }) => contactId),
              ]
            : [],
          servedParties: petitionServed
            ? [
                { name: casePetitionerName },
                ...additionalPetitioners.map(({ name }) => ({ name })),
                { name: 'IRS', role: 'irsSuperuser' },
              ]
            : undefined,
          servedPartiesCode: petitionServed ? 'B' : undefined,
          servedAt: petitionServed ? caseReceivedAt : undefined,
          serviceDate: petitionServed ? caseReceivedAt : undefined,
          userId: undefined,
        };
        const sortableDocketNumber = Case.getSortableDocketNumber(docketNumber);

        if (sortableDocketNumber === undefined) {
          throw new Error(`Unable to sort test docket number ${docketNumber}`);
        }

        const caseCaption =
          caseCaptions?.[index] ??
          (additionalPetitioners.length > 0
            ? `${[
                casePetitionerName,
                ...additionalPetitioners.map(({ name }) => name),
              ].join(', ')}, Petitioner`
            : `${casePetitionerName}, Petitioner`);
        const isLeadCase = index === 0;
        const leadDocketNumber = createdDocketNumbers[0];
        if (!isLeadCase && !leadDocketNumber) {
          throw new Error('Unable to find the test lead case docket number');
        }
        const rawCase: RawCase = {
          ...MOCK_CASE,
          associatedJudge: isLeadCase ? leadCaseJudge : memberCaseJudge,
          associatedJudgeId: isLeadCase ? leadCaseJudgeId : memberCaseJudgeId,
          caseCaption,
          caseStatusHistory: getCaseStatusHistory(
            caseStatus,
            caseReceivedAt,
            now,
            includeInitialCaseStatusHistory,
          ),
          caseType,
          consolidatedCases: [],
          createdAt: caseReceivedAt,
          docketEntries,
          docketNumber,
          docketNumberWithSuffix: docketNumber,
          filingType,
          hasVerifiedIrsNotice,
          initialCaption: caseCaption,
          isPaper,
          leadDocketNumber:
            numberOfMemberCases > 0
              ? (createdDocketNumbers[0] ?? docketNumber)
              : undefined,
          mailingDate: receivedAt
            ? formatDateString(receivedAt, FORMATS.MMDDYYYY)
            : caseYearReceived
              ? `01/02/${caseYearReceived}`
              : formatNow(FORMATS.MMDDYYYY),
          partyType:
            partyType ??
            (additionalPetitioners.length > 0
              ? PARTY_TYPES.petitionerSpouse
              : PARTY_TYPES.petitioner),
          petitionPaymentStatus: PAYMENT_STATUS.UNPAID,
          petitioners: [petitioner, ...additionalPetitioners],
          preferredTrialCity: trialLocation,
          procedureType,
          receivedAt: caseReceivedAt,
          remoteTrialGranted,
          remoteTrialGrantedDate,
          sortableDocketNumber,
          statistics: includeStatistics
            ? [
                {
                  irsDeficiencyAmount: 1,
                  irsTotalPenalties: 1,
                  year: '2001',
                  yearOrPeriod: 'Year',
                },
              ]
            : [],
          status: caseStatus,
          trialLocation,
        };

        const validatedDocketEntries = docketEntries.map(docketEntry =>
          new DocketEntry(docketEntry, {
            authorizedUser: docketClerkUser,
          }).validate(),
        );
        const caseEntity = new Case(rawCase, {
          authorizedUser: docketClerkUser,
        });
        if (index === 0 && trialSessionEntity) {
          caseEntity.setAsCalendared(trialSessionEntity);
        }
        const validatedCase = caseEntity.validate();

        await transaction
          .insertInto('dwCase')
          .values(toKyselyNewCase(validatedCase.toRawObject()))
          .execute();
        for (const validatedDocketEntry of validatedDocketEntries) {
          await transaction
            .insertInto('dwDocketEntry')
            .values(toKyselyNewDocketEntry(validatedDocketEntry.toRawObject()))
            .execute();
        }
        if (index === 0 && trialSessionEntity && trialSessionId) {
          const caseOrder = trialSessionEntity.manuallyAddCaseToCalendar({
            calendarNotes: 'Cypress test fixture',
            caseEntity: validatedCase,
            isHearing: false,
          });
          await transaction
            .insertInto('dwTrialSessionCase')
            .values(
              toKyselyNewTrialSessionCase({
                ...caseOrder,
                docketNumber,
                isHearing: false,
                trialSessionId,
              }),
            )
            .execute();
        }
        if (petitionerUser) {
          await transaction
            .insertInto('dwUserOnCase')
            .values({
              actingAsRole: ROLES.petitioner,
              docketNumber,
              representing: null,
              serviceIndicator: petitionerServiceIndicator,
              userId: petitionerUser.userId,
            })
            .execute();
        }

        createdDocketNumbers.push(docketNumber);
      }

      const leadDocketNumber = createdDocketNumbers[0];
      if (!leadDocketNumber) {
        throw new Error('Unable to create the test lead case');
      }

      return {
        leadDocketNumber,
        memberDocketNumbers: createdDocketNumbers.slice(1),
      };
    });
  } finally {
    await dbConnection.destroy();
  }

  if (!group) {
    throw new Error('Unable to create the Cypress test case group');
  }

  const docketNumbers = [group.leadDocketNumber, ...group.memberDocketNumbers];
  await indexOpenSearchCases({
    message: {
      action: 'UPSERT',
      payload: docketNumbers,
      timestamp: now,
      type: 'dwCase',
    },
  });
  await refreshCypressCaseIndexes();

  return group;
};
