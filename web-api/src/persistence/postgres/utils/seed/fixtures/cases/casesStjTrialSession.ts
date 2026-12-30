import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  CHIEF_JUDGE,
  DOCKET_NUMBER_SUFFIXES,
  PARTY_TYPES,
  PAYMENT_STATUS,
  PROCEDURE_TYPES_MAP,
} from '@shared/business/entities/EntityConstants';
import {
  calculateISODate,
  createISODateString,
} from '@shared/business/utilities/DateHandler';

export const STJ_SEED_TRIAL_LOCATION = 'Austin, Texas';

export const STJ_SEED_UNCALENDARED_TRIAL_SESSION_ID =
  'ff53221a-6324-402c-b2fa-e9035d895ed2';

export const STJ_SEED_CALENDARED_TRIAL_SESSION_ID =
  '611b70a8-ebe2-426d-839a-62a1013083c1';

export const SEEDED_DOCKET_NUMBERS_STJ = {
  '460-26': '460-26',
  '461-26': '461-26',
  '462-26': '462-26',
  '463-26': '463-26',
  '464-26': '464-26',
  '465-26': '465-26',
  '466-26': '466-26',
  '467-26': '467-26',
  '471-26': '471-26',
  '472-26': '472-26',
} as const;

const caseCreatedAt = createISODateString();
const caseReceivedAt = calculateISODate({
  howMuch: -30,
  units: 'days',
});

const createPetitioner = ({
  contactId,
  name,
}: {
  contactId: string;
  name: string;
}) => ({
  address1: '123 Seed Street',
  city: 'Austin',
  contactId,
  contactType: 'petitioner',
  countryType: 'domestic',
  email: 'petitioner@example.com',
  entityName: 'Petitioner',
  isAddressSealed: false,
  name,
  phone: '512-555-0100',
  postalCode: '78701',
  sealedAndUnavailable: false,
  serviceIndicator: 'Electronic',
  state: 'TX',
});

const baseReadyForTrialCase = {
  associatedJudge: CHIEF_JUDGE,
  automaticBlocked: false,
  blocked: false,
  createdAt: caseCreatedAt,
  filingType: 'Myself',
  hasPendingItems: false,
  hasVerifiedIrsNotice: false,
  isPaper: false,
  isSealed: false,
  noticeOfAttachments: false,
  orderDesignatingPlaceOfTrial: false,
  orderForAmendedPetition: false,
  orderForAmendedPetitionAndFilingFee: false,
  orderForCds: false,
  orderForFilingFee: false,
  orderForRatification: false,
  orderToShowCause: false,
  partyType: PARTY_TYPES.petitioner,
  petitionPaymentDate: caseReceivedAt,
  petitionPaymentMethod: 'check',
  petitionPaymentStatus: PAYMENT_STATUS.PAID,
  preferredTrialCity: STJ_SEED_TRIAL_LOCATION,
  procedureType: PROCEDURE_TYPES_MAP.regular,
  // QC complete for the uncalendared session so Set Calendar calendars them.
  qcCompleteForTrial: { [STJ_SEED_UNCALENDARED_TRIAL_SESSION_ID]: true },
  receivedAt: caseReceivedAt,
  petitioners: [],
  docketEntries: [],
  hearings: [],
  correspondence: [],
  consolidatedCases: [],
};

export const casesStjTrialSession: Omit<RawCase, 'docketNumberWithSuffix'>[] = [
  {
    ...baseReadyForTrialCase,
    caseCaption: 'STJ Eligible Ready For Trial, Petitioner',
    caseType: CASE_TYPES_MAP.cdp,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['460-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    initialCaption: 'STJ Eligible Ready For Trial, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    isStjEligible: true,
    sortableDocketNumber: 2026000460,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: '46c33fb9-b717-469b-8eea-0fb436bb9083',
        name: 'STJ Eligible Ready For Trial',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    caseCaption: 'STJ Ineligible Passport Ready For Trial, Petitioner',
    caseType: CASE_TYPES_MAP.passport,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['461-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
    initialCaption: 'STJ Ineligible Passport Ready For Trial, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
    isStjEligible: false,
    sortableDocketNumber: 2026000461,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: '1b88a02b-d0e2-4abf-b301-123031b75fb6',
        name: 'STJ Ineligible Passport Ready For Trial',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    caseCaption:
      'STJ Ineligible Worker Classification Ready For Trial, Petitioner',
    caseType: CASE_TYPES_MAP.workerClassification,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['464-26'],
    initialCaption:
      'STJ Ineligible Worker Classification Ready For Trial, Petitioner',
    initialDocketNumberSuffix: '_',
    isStjEligible: false,
    sortableDocketNumber: 2026000464,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: 'c9e2a7f3-6b4d-5e0c-1a3f-2d5b8c0e4f6a',
        name: 'STJ Ineligible Worker Classification Ready For Trial',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    caseCaption: 'STJ Ineligible Innocent Spouse Ready For Trial, Petitioner',
    caseType: CASE_TYPES_MAP.innocentSpouse,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['465-26'],
    initialCaption:
      'STJ Ineligible Innocent Spouse Ready For Trial, Petitioner',
    initialDocketNumberSuffix: '_',
    isStjEligible: false,
    sortableDocketNumber: 2026000465,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: 'd0f3b8a4-7c5e-6f1d-2b4a-3e6c9d1f5a7b',
        name: 'STJ Ineligible Innocent Spouse Ready For Trial',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    associatedJudge: 'Colvin',
    associatedJudgeId: 'dabbad00-18d0-43ec-bafb-654e83405416',
    caseCaption: 'STJ Eligible Calendared Open, Petitioner',
    caseType: CASE_TYPES_MAP.cdp,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['462-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    initialCaption: 'STJ Eligible Calendared Open, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    isStjEligible: true,
    sortableDocketNumber: 2026000462,
    status: CASE_STATUS_TYPES.calendared,
    trialDate: calculateISODate({ howMuch: 1, units: 'months' }),
    trialLocation: STJ_SEED_TRIAL_LOCATION,
    trialSessionId: STJ_SEED_CALENDARED_TRIAL_SESSION_ID,
    trialTime: '10:00',
    petitioners: [
      createPetitioner({
        contactId: 'a7c0e5d1-4f2b-4c8a-9e1d-0b3f6a8c2d4e',
        name: 'STJ Eligible Calendared Open',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    associatedJudge: 'Colvin',
    associatedJudgeId: 'dabbad00-18d0-43ec-bafb-654e83405416',
    caseCaption: 'STJ Ineligible Passport Calendared Open, Petitioner',
    caseType: CASE_TYPES_MAP.passport,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['466-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
    initialCaption: 'STJ Ineligible Passport Calendared Open, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
    isStjEligible: false,
    sortableDocketNumber: 2026000466,
    status: CASE_STATUS_TYPES.calendared,
    trialDate: calculateISODate({ howMuch: 1, units: 'months' }),
    trialLocation: STJ_SEED_TRIAL_LOCATION,
    trialSessionId: STJ_SEED_CALENDARED_TRIAL_SESSION_ID,
    trialTime: '10:00',
    petitioners: [
      createPetitioner({
        contactId: 'e1a4c9b5-8d6f-7a2e-3c5b-4f7d0e2a6b8c',
        name: 'STJ Ineligible Passport Calendared Open',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    caseCaption: 'STJ Eligible Removed From Trial, Petitioner',
    caseType: CASE_TYPES_MAP.cdp,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['467-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    initialCaption: 'STJ Eligible Removed From Trial, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    isStjEligible: true,
    sortableDocketNumber: 2026000467,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: 'f2b5d0c6-9e7a-8b3f-4d6c-5a8e1f3b7c9d',
        name: 'STJ Eligible Removed From Trial',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    caseCaption: 'STJ Ineligible Passport Removed From Trial, Petitioner',
    caseType: CASE_TYPES_MAP.passport,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['463-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
    initialCaption: 'STJ Ineligible Passport Removed From Trial, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
    isStjEligible: false,
    sortableDocketNumber: 2026000463,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: 'b8d1f6e2-5a3c-4d9b-0f2e-1c4a7b9d3e5f',
        name: 'STJ Ineligible Passport Removed From Trial',
      }),
    ],
  },
  {
    // Lead case of a consolidated group that is also sealed and has a remote
    // trial granted, so all icons render together and their order can be checked.
    ...baseReadyForTrialCase,
    caseCaption: 'STJ Eligible Sealed Remote Lead Case, Petitioner',
    caseType: CASE_TYPES_MAP.cdp,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['471-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    initialCaption: 'STJ Eligible Sealed Remote Lead Case, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
    isSealed: true,
    isStjEligible: true,
    leadDocketNumber: SEEDED_DOCKET_NUMBERS_STJ['471-26'],
    remoteTrialGranted: true,
    remoteTrialGrantedDate: caseReceivedAt,
    sealedDate: caseReceivedAt,
    sortableDocketNumber: 2026000471,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: '9a4e7c21-3f5b-4d8a-b6e2-7c1d9f0a4b71',
        name: 'STJ Eligible Sealed Remote Lead Case',
      }),
    ],
  },
  {
    ...baseReadyForTrialCase,
    caseCaption: 'STJ Eligible Whistleblower Member Case, Petitioner',
    caseType: CASE_TYPES_MAP.whistleblower,
    docketNumber: SEEDED_DOCKET_NUMBERS_STJ['472-26'],
    docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.WHISTLEBLOWER,
    initialCaption: 'STJ Eligible Whistleblower Member Case, Petitioner',
    initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.WHISTLEBLOWER,
    isStjEligible: true,
    leadDocketNumber: SEEDED_DOCKET_NUMBERS_STJ['471-26'],
    sortableDocketNumber: 2026000472,
    status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    petitioners: [
      createPetitioner({
        contactId: '2d6b8f13-7e4a-4c9d-a5f1-3b8e0c2d6472',
        name: 'STJ Eligible Whistleblower Member Case',
      }),
    ],
  },
];
