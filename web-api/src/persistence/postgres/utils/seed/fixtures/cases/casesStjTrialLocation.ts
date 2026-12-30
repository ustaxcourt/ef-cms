import {
  AUTOMATIC_BLOCKED_REASONS,
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  DOCKET_NUMBER_SUFFIXES,
} from '@shared/business/entities/EntityConstants';
import {
  baseReadyForTrialCase,
  createPetitioner,
} from '@web-api/persistence/postgres/utils/seed/fixtures/cases/casesStjTrialSession';

export const SEEDED_DOCKET_NUMBERS_STJ_BLOCKED = {
  '468-26': '468-26',
  '469-26': '469-26',
  '470-26': '470-26',
} as const;

export const casesStjTrialLocation: Omit<RawCase, 'docketNumberWithSuffix'>[] =
  [
    {
      ...baseReadyForTrialCase,
      blocked: true,
      blockedDate: '2026-11-02T05:00:00.000Z',
      blockedReason: 'STJ eligible manual block',
      caseCaption: 'STJ Eligible Blocked, Petitioner',
      caseType: CASE_TYPES_MAP.cdp,
      docketNumber: SEEDED_DOCKET_NUMBERS_STJ_BLOCKED['468-26'],
      docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
      initialCaption: 'STJ Eligible Blocked, Petitioner',
      initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.LIEN_LEVY,
      isStjEligible: true,
      petitioners: [
        createPetitioner({
          contactId: '3f0f3f0b-5d0e-4a55-9d0e-6a1f1f5c4681',
          name: 'STJ Eligible Blocked',
        }),
      ],
      sortableDocketNumber: 2026000468,
      status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    },
    {
      ...baseReadyForTrialCase,
      automaticBlocked: true,
      automaticBlockedDate: '2026-11-03T05:00:00.000Z',
      automaticBlockedReason: AUTOMATIC_BLOCKED_REASONS.pending,
      caseCaption: 'STJ Ineligible Passport Blocked, Petitioner',
      caseType: CASE_TYPES_MAP.passport,
      docketNumber: SEEDED_DOCKET_NUMBERS_STJ_BLOCKED['469-26'],
      docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
      initialCaption: 'STJ Ineligible Passport Blocked, Petitioner',
      initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.PASSPORT,
      isStjEligible: false,
      petitioners: [
        createPetitioner({
          contactId: '7c1b8a52-0c3d-4f7e-8b61-2d9e5a7f4692',
          name: 'STJ Ineligible Passport Blocked',
        }),
      ],
      sortableDocketNumber: 2026000469,
      status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    },
    {
      ...baseReadyForTrialCase,
      blocked: true,
      blockedDate: '2026-11-04T05:00:00.000Z',
      blockedReason: 'STJ eligibility not stored',
      caseCaption: 'STJ Eligibility Not Stored Blocked, Petitioner',
      caseType: CASE_TYPES_MAP.whistleblower,
      docketNumber: SEEDED_DOCKET_NUMBERS_STJ_BLOCKED['470-26'],
      docketNumberSuffix: DOCKET_NUMBER_SUFFIXES.WHISTLEBLOWER,
      initialCaption: 'STJ Eligibility Not Stored Blocked, Petitioner',
      initialDocketNumberSuffix: DOCKET_NUMBER_SUFFIXES.WHISTLEBLOWER,
      petitioners: [
        createPetitioner({
          contactId: 'b5e64d1a-92f7-4c08-a3d4-8f0c6b2e4703',
          name: 'STJ Eligibility Not Stored Blocked',
        }),
      ],
      sortableDocketNumber: 2026000470,
      status: CASE_STATUS_TYPES.generalDocketReadyForTrial,
    },
  ];
