/* eslint-disable max-lines */
import { FORMATS, formatNow } from '@shared/business/utilities/DateHandler';
import {
  flatten,
  invert,
  omit,
  pick,
  sortBy,
  union,
  uniq,
  without,
} from 'lodash';
import { COURT_ISSUED_EVENTS } from '@shared/business/entities/docketEntry/courtIssuedEventCodes';
import { EXTERNAL_FILING_EVENTS } from '@shared/business/entities/docketEntry/externalFilingEvents';
import { ProcessPaymentResponse } from 'node_modules/@ustaxcourt/payment-portal/dist';
import {
  INTERNAL_FILING_EVENTS,
  InternalFilingEvent,
} from '@shared/business/entities/docketEntry/internalFilingEvents';
import { RawStatistic } from '@shared/business/entities/Statistic';

export const STATE_KEYS = {
  DOCKET_RECORD_TABLE_SORT: 'DOCKET_RECORD_TABLE_SORT',
  TERM_BUILDER_INFORMATION: 'TERM_BUILDER_INFORMATION',
  PENDING_REPORT_TABLE_SORT: 'PENDING_REPORT_TABLE_SORT',
  RECENT_FILINGS_TABLE_SORT: 'RECENT_FILINGS_TABLE_SORT',
  CONSOLIDATED_CASE_DEADLINES: 'CONSOLIDATED_CASE_DEADLINES',
  CASE_LIST_TABLE_SORT: 'CASE_LIST_TABLE_SORT',
} as const;

export const DEBOUNCE_TIME_MILLISECONDS = 500;

// if repeatedly using the same rules to validate how an input should be formatted, capture it here.

// any combination of alphanumeric characters only
export const BAR_NUMBER_MATCHER = /^[a-zA-Z0-9]+$/;

export const COURT_ISSUED_EVENT_CODES = COURT_ISSUED_EVENTS;

export const EVENT_CODES_THAT_ALLOW_FREE_TEXT = ['O', 'NOT', 'OJR'];

// a number (100 to 99999) followed by a - and a 2 digit year
export const DOCKET_NUMBER_MATCHER = /^([1-9]\d{2,4}-\d{2})$/;

// a number (100 to 99999) followed by a - and a 2 digit year, with an optional alphabetic suffix
export const DOCKET_NUMBER_SEARCH_MATCHER = /^([1-9]\d{2,4}-\d{2}[a-zA-Z]*)$/;

export const CURRENT_YEAR = +formatNow(FORMATS.YEAR);

export const DEFAULT_PRACTITIONER_BIRTH_YEAR = 1950;

export const COLD_CASE_LOOKBACK_IN_DAYS = 120;

export const DAYS_IN_WEEK = 7;
export const DAYS_TO_WEEK_END = 6;

export const CLERK_OF_COURT_DASHBOARD_LABELS = {
  TRIAL_SESSIONS_HEADER: 'Trial Sessions',
  WEEK_CURRENT: 'This Week',
  WEEK_NEXT: 'Next Week',
  EMPTY_MESSAGE_CURRENT_WEEK: 'There are no trial sessions for this week.',
  EMPTY_MESSAGE_NEXT_WEEK: 'There are no trial sessions for next week.',
  FIELD_START_DATE: 'Start Date',
  FIELD_DUE_DATE: 'Due Date',
  FIELD_PROC_TYPE: 'Proc. Type',
  FIELD_CITY: 'City',
  FIELD_EST_END_DATE: 'Est. End Date',
  FIELD_SESSION_TYPE: 'Session Type',
  FIELD_JUDGE: 'Judge',
  FIELD_CLERK: 'Clerk',
  FALLBACK_UNASSIGNED: 'Unassigned',
  FALLBACK_EMPTY: '—',
} as const;

export const MAX_PRACTITIONER_DOCUMENT_DESCRIPTION_CHARACTERS = 1000;

export const MAX_PREFERRED_LANGUAGE_CHARACTERS = 20;
export const MAX_PREFERRED_COMMUNICATION_METHOD_CHARACTERS = 20;

export const MAX_MESSAGE_SUBJECT_CHARACTERS = 250;

export const EXHIBIT_EVENT_CODES = [
  'EXH',
  'EXS',
  'PTE',
  'HE',
  'TE',
  'M123',
  'STIP',
];

export const AMENDMENT_EVENT_CODES = ['AMAT', 'ADMT'];

export const STANDING_ORDER_EVENT_CODES = ['SPOS', 'SPTO', 'SSO'];

export const CLERK_OF_THE_COURT_CONFIGURATION = 'clerk-of-court-configuration';

export const FETCHED_TRIAL_SESSIONS_TIMESTAMP_KEY =
  'FetchedTrialSessionsTimestamp';

export const PUBLIC_TRIAL_SESSIONS_DATA_KEY = 'publicTrialSessionsData';

// city, state, optional unique ID (generated automatically in testing files)
export const TRIAL_LOCATION_MATCHER = /^[a-zA-Z ]+, [a-zA-Z ]+, [0-9]+$/;

export const PARTIES_CODES = { BOTH: 'B', PETITIONER: 'P', RESPONDENT: 'R' };

export const AMENDED_PETITION_FORM_NAME = 'amended-petition-form.pdf';

export const ALL_SELECTION = 'all';

export const MULTI_SELECT_PLACEHOLDER = '- Select one or more -';

export const TRIAL_SESSION_PROCEEDING_TYPES = {
  inPerson: 'In Person',
  remote: 'Remote',
  reporting: 'Reporting',
} as const;

export type TrialSessionProceedingType =
  (typeof TRIAL_SESSION_PROCEEDING_TYPES)[keyof typeof TRIAL_SESSION_PROCEEDING_TYPES];

export const TRIAL_SESSION_SCOPE_TYPES = {
  locationBased: 'Location-based',
  standaloneRemote: 'Standalone Remote',
} as const;

export type TrialSessionScope =
  (typeof TRIAL_SESSION_SCOPE_TYPES)[keyof typeof TRIAL_SESSION_SCOPE_TYPES];

export type DocketEntryRelation = {
  disposition: string;
  docketEntryId: string;
};

export const MOTION_DISPOSITIONS = {
  DENIED: 'DENIED',
  GRANTED: 'GRANTED',
  GRANTED_IN_PART: 'GRANTED IN PART',
  DENIED_IN_PART: 'DENIED IN PART',
  GRANTED_IN_PART_AND_DENIED_IN_PART: 'GRANTED IN PART AND DENIED IN PART',
};

export const MOTION_DISPOSITION_VERBIAGE = {
  DENIED: {
    MOTION: ['DENIED BY'],
    ORDER: ['DENYING'],
  },
  GRANTED: {
    MOTION: ['GRANTED BY'],
    ORDER: ['GRANTING'],
  },
  'GRANTED IN PART': {
    MOTION: ['GRANTED IN PART BY'],
    ORDER: ['GRANTING IN PART'],
  },
  'DENIED IN PART': {
    MOTION: ['DENIED IN PART BY'],
    ORDER: ['DENYING IN PART'],
  },
  'GRANTED IN PART AND DENIED IN PART': {
    MOTION: ['GRANTED IN PART BY', 'DENIED IN PART BY'],
    ORDER: ['GRANTING IN PART', 'DENYING IN PART'],
  },
};

export const PARTY_VIEW_TABS = {
  participantsAndCounsel: 'Intervenor/Participant(s)',
  petitionersAndCounsel: 'Petitioner(s) & Counsel',
  respondentCounsel: 'Respondent Counsel',
};

export const ALLOWLIST_FEATURE_FLAGS = {
  AWS_BATCH_ZIPPER_MINIMUM_COUNT: {
    key: 'aws-batch-zipper-minimum-count',
  },
  CHIEF_JUDGE_NAME: {
    key: 'chief-judge-name',
  },
  DOCUMENT_VISIBILITY_POLICY_CHANGE_DATE: {
    key: 'document-visibility-policy-change-date',
  },
  E_CONSENT_FIELDS_ENABLED_FEATURE_FLAG: {
    key: 'e-consent-fields-enabled-feature-flag',
  },
  ENABLE_PAYMENT_PORTAL_INTEGRATION: {
    key: 'enable-payment-portal-integration',
  },
  MOTION_VISIBILITY_POLICY_CHANGE_DATE: {
    key: 'motion-visibility-policy-change-date',
  },
  NEW_TRIAL_CITIES: {
    key: 'new-trial-cities',
  },
  REPORTING_CALENDARS: {
    key: 'reporting-calendars',
  },
  RESTRICTED_EVENT_CODES: {
    key: 'restricted-event-codes',
  },
  USE_CHANGE_OF_ADDRESS_LAMBDA: {
    disabledMessage:
      'A flag to know when to use the change of address lambda for processing.',
    key: 'use-change-of-address-lambda',
  },
  ALLOW_IDP_LOGIN: {
    key: 'allow-idp-login',
  },
} as const;

type FeatureFlags = typeof ALLOWLIST_FEATURE_FLAGS;
export type FeatureFlagKeys = FeatureFlags[keyof FeatureFlags]['key'];

export const CONFIGURATION_ITEM_KEYS = {
  SECTION_OUTBOX_NUMBER_OF_DAYS: {
    key: 'section-outbox-number-of-days',
  },
};

export const DEFAULT_PROCEEDING_TYPE = TRIAL_SESSION_PROCEEDING_TYPES.inPerson;

export const SERVICE_INDICATOR_TYPES = {
  SI_ELECTRONIC: 'Electronic',
  SI_NONE: 'None',
  SI_PAPER: 'Paper',
} as const;

export const DOCUMENT_PROCESSING_STATUS_OPTIONS = {
  COMPLETE: 'complete',
  ERROR_ADDING_COVERSHEET: 'error_adding_coversheet',
  PENDING: 'pending',
};

export const NOTICE_OF_CHANGE_CONTACT_INFORMATION_MAP = [
  {
    documentType: 'Notice of Change of Address',
    eventCode: 'NCA',
    title: 'Notice of Change of Address',
  },
  {
    documentType: 'Notice of Change of Address and Telephone Number',
    eventCode: 'NCAP',
    title: 'Notice of Change of Address and Telephone Number',
  },
  {
    documentType: 'Notice of Change of Telephone Number',
    eventCode: 'NCP',
    title: 'Notice of Change of Telephone Number',
  },
  {
    documentType: 'Notice of Change of Email Address',
    eventCode: 'NOCE',
    title: 'Notice of Change of Email Address',
  },
];

export const NOTICE_OF_CHANGE_CONTACT_INFORMATION_EVENT_CODES =
  NOTICE_OF_CHANGE_CONTACT_INFORMATION_MAP.map(n => n.eventCode);

export const CHIEF_JUDGE = 'Chief Judge';

export const DOCKET_NUMBER_SUFFIXES = {
  DECLARATORY_JUDGEMENTS_FOR_EXEMPT_ORGS: 'X',
  DECLARATORY_JUDGEMENTS_FOR_RETIREMENT_PLAN_REVOCATION: 'R',
  DISCLOSURE: 'D',
  LIEN_LEVY: 'L',
  PASSPORT: 'P',
  SMALL: 'S',
  SMALL_LIEN_LEVY: 'SL',
  WHISTLEBLOWER: 'W',
};

export const HIGH_PRIORITY_SUFFIXES = [
  DOCKET_NUMBER_SUFFIXES.LIEN_LEVY, // L
  DOCKET_NUMBER_SUFFIXES.PASSPORT, // P
  DOCKET_NUMBER_SUFFIXES.SMALL_LIEN_LEVY, // SL
];

export const CASE_STATUS_TYPES = {
  assignedCase: 'Assigned - Case', // Case has been assigned to a judge
  assignedMotion: 'Assigned - Motion', // Someone has requested a judge for the case
  calendared: 'Calendared', // Case has been scheduled for trial
  cav: 'CAV', // Core alternative valuation
  closed: 'Closed', // Judge has made a ruling to close the case (either because it has been settled, adjudicated, or withdrawn)
  closedDismissed: 'Closed - Dismissed', // Judge has made a ruling to close the case because it has been dismissed
  generalDocket: 'General Docket - Not at Issue', // Submitted to the IRS
  generalDocketReadyForTrial: 'General Docket - At Issue (Ready for Trial)', // Case is ready for trial
  jurisdictionRetained: 'Jurisdiction Retained', // Jurisdiction of a case is retained by a specific judge — usually after the case is on a judge’s trial calendar
  new: 'New', // Case has not been QCed
  onAppeal: 'On Appeal', // After the trial, the case has gone to the appeals court
  rule155: 'Rule 155', // Where the Court has filed or stated its opinion or issued a dispositive order determining the issues in a case, it may withhold entry of its decision for the purpose of permitting the parties to submit computations pursuant to the Court’s determination of the issues, showing the correct amount to be included in the decision.
  submitted: 'Submitted', // Submitted to the judge for decision
  submittedRule122: 'Submitted - Rule 122', // Case submitted for decision without requiring a trial
} as const;
export type CaseStatus =
  (typeof CASE_STATUS_TYPES)[keyof typeof CASE_STATUS_TYPES];

export const CASE_STATUS_EXPLAINERS = {
  [CASE_STATUS_TYPES.assignedCase]: 'Case is before a judge.',
  [CASE_STATUS_TYPES.assignedMotion]: 'Motion is before a judge.',
  [CASE_STATUS_TYPES.cav]: 'Awaiting resolution.',
  [CASE_STATUS_TYPES.generalDocket]:
    'Case is awaiting calendaring or assignment.',
  [CASE_STATUS_TYPES.generalDocketReadyForTrial]:
    'Case is awaiting calendaring or assignment.',
  [CASE_STATUS_TYPES.new]: 'Petition has been filed with the court.',
  [CASE_STATUS_TYPES.jurisdictionRetained]: 'Case is before a judge.',
  [CASE_STATUS_TYPES.onAppeal]: 'Case is on appeal.',
  [CASE_STATUS_TYPES.rule155]: 'Case is awaiting computations.',
  [CASE_STATUS_TYPES.submitted]: 'Awaiting resolution.',
  [CASE_STATUS_TYPES.submittedRule122]: 'Awaiting resolution.',
  [CASE_STATUS_TYPES.calendared]: 'Case is scheduled for trial or hearing.',
  [CASE_STATUS_TYPES.closed]: 'Case is closed.',
  [CASE_STATUS_TYPES.closedDismissed]: 'Case is closed.',
};

export const CASE_STJ_THRESHOLD = 50000;

export const CAV_AND_SUBMITTED_CASE_STATUS = [
  CASE_STATUS_TYPES.cav,
  CASE_STATUS_TYPES.submitted,
  CASE_STATUS_TYPES.submittedRule122,
];

export type CAV_AND_SUBMITTED_CASE_STATUS_TYPES =
  typeof CAV_AND_SUBMITTED_CASE_STATUS;

export const CLOSED_CASE_STATUSES = [
  CASE_STATUS_TYPES.closed,
  CASE_STATUS_TYPES.closedDismissed,
];

export const DEFAULT_FILTERED_BLOCKED_CASE_STATUSES = [
  CASE_STATUS_TYPES.generalDocket,
  CASE_STATUS_TYPES.generalDocketReadyForTrial,
  CASE_STATUS_TYPES.assignedCase,
  CASE_STATUS_TYPES.assignedMotion,
];

export const SUGGESTED_TRIAL_SESSION_TITLES = {
  invalid: 'Unable to create term',
  success: 'Successfully generated suggested term.',
  warning: 'Successfully generated suggested term with warnings',
  validation: 'Please correct the following errors on the page:',
};

export const DOCUMENT_RELATIONSHIPS = {
  PRIMARY: 'primaryDocument',
  PRIMARY_SUPPORTING: 'primarySupportingDocument',
  SECONDARY: 'secondaryDocument',
  SECONDARY_SUPPORTING: 'secondarySupportingDocument',
  SUPPORTING: 'supportingDocument',
};

export const DOCUMENT_SERVED_MESSAGES = {
  ENTRY_ADDED: 'Your entry has been added to the docket record.',
  EXTERNAL_ENTRY_ADDED:
    'Document filed and is accessible from the Docket Record.',
  GENERIC: 'Document served.',
  SELECTED_CASES: 'Document filed and is accessible from the Docket Record.',
};

export const DOCUMENT_SEARCH_SORT = {
  FILING_DATE_ASC: 'FILING_DATE_ASC',
  FILING_DATE_DESC: 'FILING_DATE_DESC',
  NUMBER_OF_PAGES_ASC: 'NUMBER_OF_PAGES_ASC',
  NUMBER_OF_PAGES_DESC: 'NUMBER_OF_PAGES_DESC',
};

export const TODAYS_ORDERS_SORTS = {
  ...DOCUMENT_SEARCH_SORT,
};

export const TODAYS_ORDERS_SORT_DEFAULT = TODAYS_ORDERS_SORTS.FILING_DATE_DESC;

// This docket entry type isn't defined anywhere else
export const STIN_DOCKET_ENTRY_TYPE = {
  documentType: 'Statement of Taxpayer Identification',
  eventCode: 'STIN',
  sort: 1,
  tabTitle: 'STIN',
};

const pickEventCode = (d: { eventCode: string }): string => d.eventCode;

export const MINUTE_ENTRIES_MAP = {
  captionOfCaseIsAmended: {
    description:
      'Caption of case is amended from [lastCaption] [CASE_CAPTION_POSTFIX] to [caseCaption] [CASE_CAPTION_POSTFIX]',
    documentType: 'Caption of case is amended',
    eventCode: 'MINC',
    isUnservable: true,
  },
  dockedNumberIsAmended: {
    description:
      'Docket Number is amended from [lastDocketNumber] to [newDocketNumber]',
    documentType: 'Docket Number is amended',
    eventCode: 'MIND',
    isUnservable: true,
  },
  filingFeePaid: {
    description: 'Filing Fee Paid',
    documentType: 'Filing Fee Paid',
    eventCode: 'FEE',
    isUnservable: true,
  },
  filingFeeWaived: {
    description: 'Filing Fee Waived',
    documentType: 'Filing Fee Waived',
    eventCode: 'FEEW',
    isUnservable: true,
  },
  requestForPlaceOfTrial: {
    documentTitle: 'Request for Place of Trial at [Place]',
    documentType: 'Request for Place of Trial',
    eventCode: 'RQT',
    isUnservable: false,
  },
};

export const UNSERVABLE_EVENT_CODES = [
  ...COURT_ISSUED_EVENT_CODES,
  ...Object.values(MINUTE_ENTRIES_MAP),
]
  .filter(d => d.isUnservable)
  .map(pickEventCode);

export const CASE_DISMISSAL_ORDER_TYPES = COURT_ISSUED_EVENT_CODES.filter(
  d => d.closesAndDismissesCase,
).map(pickEventCode);

export const ORDER_TYPES = [
  {
    documentType: 'Order',
    eventCode: 'O',
    overrideFreeText: true,
  },
  {
    documentTitle: 'Order of Dismissal for Lack of Jurisdiction',
    documentType: 'Order of Dismissal for Lack of Jurisdiction',
    eventCode: 'ODJ',
    overrideFreeText: true,
  },
  {
    documentTitle: 'Order of Dismissal',
    documentType: 'Order of Dismissal',
    eventCode: 'OD',
    overrideFreeText: true,
  },
  {
    documentTitle: 'Order of Dismissal and Decision',
    documentType: 'Order of Dismissal and Decision',
    eventCode: 'ODD',
    overrideFreeText: true,
  },
  {
    documentTitle: 'Order for Filing Fee',
    documentType: 'Order for Filing Fee',
    eventCode: 'OF',
    overrideFreeText: false,
  },
  {
    documentTitle: 'Order for Amended Petition',
    documentType: 'Order for Amended Petition',
    eventCode: 'OAP',
    overrideFreeText: false,
  },
  {
    documentTitle: 'Order for Amended Petition and Filing Fee',
    documentType: 'Order for Amended Petition and Filing Fee',
    eventCode: 'OAPF',
    overrideFreeText: false,
  },
  {
    documentTitle: 'Order to Show Cause',
    documentType: 'Order to Show Cause',
    eventCode: 'OSC',
    overrideFreeText: true,
  },
  {
    documentTitle: 'Order petr(s) to show cause why "S" should not be removed',
    documentType: 'Order petr(s) to show cause why "S" should not be removed',
    eventCode: 'OSCP',
    overrideFreeText: false,
  },
  {
    documentTitle: 'Order and Decision',
    documentType: 'Order and Decision',
    eventCode: 'OAD',
    overrideFreeText: true,
  },
  {
    documentTitle: 'Decision',
    documentType: 'Decision',
    eventCode: 'DEC',
    overrideFreeText: true,
  },
  {
    documentType: 'Notice',
    eventCode: 'NOT',
    overrideFreeText: true,
  },
];

export const BENCH_OPINION_EVENT_CODE = 'OST';

export const NOTICE_EVENT_CODE = 'NOT';

export const NOTICE_OF_WITHDRAWAL_EVENT_CODE = 'NOTW';

export const NOTICE_OF_WITHDRAWAL_DOCUMENT_TYPE =
  'Notice of Withdrawal as Counsel';

export const MOTION_TO_WITHDRAW_AS_COUNSEL_EVENT_CODE = 'M112';

export const MOTION_TO_WITHDRAW_AS_COUNSEL_DOCUMENT_TYPE =
  'Motion to Withdraw as Counsel';

export const ADVANCED_SEARCH_OPINION_TYPES = {
  Bench: BENCH_OPINION_EVENT_CODE,
  Memorandum: 'MOP',
  Summary: 'SOP',
  'T.C.': 'TCOP',
};

export const ADVANCED_SEARCH_OPINION_TYPES_LIST = [
  {
    eventCode: ADVANCED_SEARCH_OPINION_TYPES['T.C.'],
    label: 'T.C.',
  },
  {
    eventCode: ADVANCED_SEARCH_OPINION_TYPES.Memorandum,
    label: 'Memorandum',
  },
  {
    eventCode: ADVANCED_SEARCH_OPINION_TYPES.Summary,
    label: 'Summary',
  },
  {
    eventCode: ADVANCED_SEARCH_OPINION_TYPES.Bench,
    label: 'Bench Opinion (Order of Service of Transcript)',
  },
];
export const ORDER_EVENT_CODES = COURT_ISSUED_EVENT_CODES.filter(
  d => d.isOrder && d.eventCode !== BENCH_OPINION_EVENT_CODE,
).map(pickEventCode);

export const GENERIC_ORDER_EVENT_CODE = COURT_ISSUED_EVENT_CODES.find(
  d => d.documentType === 'Order',
)!.eventCode;

export const DOCUMENT_NOTICE_EVENT_CODES = COURT_ISSUED_EVENT_CODES.filter(
  d => d.isNotice,
).map(pickEventCode);

export const OPINION_DOCUMENT_TYPES = COURT_ISSUED_EVENT_CODES.filter(
  d => d.isOpinion,
);
export const OPINION_EVENT_CODES_WITHOUT_BENCH_OPINION = [
  ...OPINION_DOCUMENT_TYPES.map(pickEventCode),
];

export const OPINION_EVENT_CODES_WITH_BENCH_OPINION = [
  ...OPINION_EVENT_CODES_WITHOUT_BENCH_OPINION,
  BENCH_OPINION_EVENT_CODE,
];

export const DOCUMENT_EXTERNAL_CATEGORIES = Object.keys(EXTERNAL_FILING_EVENTS);
export const DOCUMENT_INTERNAL_CATEGORIES = Object.keys(INTERNAL_FILING_EVENTS);
export const COURT_ISSUED_EVENT_CODES_REQUIRING_COVERSHEET =
  COURT_ISSUED_EVENT_CODES.filter(d => d.requiresCoversheet).map(pickEventCode);

export const DOCKET_ENTRY_DOCUMENT_INFO_FIELDS = [
  'additionalInfo',
  'additionalInfo2',
  'addToCoversheet',
  'attachments',
  'certificateOfService',
  'certificateOfServiceDate',
  'date',
  'docketNumbers',
  'documentTitle',
  'documentType',
  'eventCode',
  'filedBy',
  'filers',
  'filingDate',
  'freeText',
  'hasOtherFilingParty',
  'judge',
  'lodged',
  'objections',
  'ordinalValue',
  'otherFilingParty',
  'otherIteration',
  'partyIrsPractitioner',
  'pending',
  'previousDocument',
  'secondaryDocument',
  'serviceDate',
  'trialLocation',
] as const;

export const EVENT_CODES_REQUIRING_SIGNATURE = COURT_ISSUED_EVENT_CODES.filter(
  d => d.requiresSignature,
).map(pickEventCode);

// _without returns a new array with values from arg1 sans values subsequent args
export const EVENT_CODES_REQUIRING_JUDGE_SIGNATURE = without(
  EVENT_CODES_REQUIRING_SIGNATURE,
  'NTD',
  'NOT',
);

export const JUDGE_ACTIVITY_REPORT_ORDER_EVENT_CODES = ORDER_EVENT_CODES.filter(
  eventCode => {
    const excludedOrderEventCodes = [
      'OAJ',
      ...STANDING_ORDER_EVENT_CODES,
      'OST',
    ];
    return !excludedOrderEventCodes.includes(eventCode);
  },
);

export const EXTERNAL_DOCUMENT_TYPES = flatten(
  Object.values(EXTERNAL_FILING_EVENTS),
).map(t => t.documentType);

EXTERNAL_DOCUMENT_TYPES.push('Motion to Withdraw Counsel by Party');

export const INTERNAL_DOCUMENT_TYPES = flatten(
  Object.values(INTERNAL_FILING_EVENTS),
).map(t => t.documentType);

INTERNAL_DOCUMENT_TYPES.push('Motion to Withdraw Counsel by Party');

export const COURT_ISSUED_DOCUMENT_TYPES = COURT_ISSUED_EVENT_CODES.map(
  t => t.documentType,
);

export const AUTOGENERATED_EXTERNAL_DOCUMENT_TYPES = flatten(
  Object.values(EXTERNAL_FILING_EVENTS),
)
  .filter((d: Record<string, any>) => d.isAutogenerated)
  .map(d => d.documentType);

export const AUTOGENERATED_INTERNAL_DOCUMENT_TYPES = flatten(
  Object.values(INTERNAL_FILING_EVENTS),
)
  .filter((d: Record<string, any>) => d.isAutogenerated)
  .map(d => d.documentType);

export const EXTERNAL_DOCUMENTS_ARRAY = flatten(
  Object.values(EXTERNAL_FILING_EVENTS),
);

export const INTERNAL_DOCUMENTS_ARRAY = flatten(
  Object.values(INTERNAL_FILING_EVENTS),
);

export const MINUTE_SHEET_EVENT_CODES = [
  ...COURT_ISSUED_EVENTS.filter(d => d.scenario === 'Type F').map(
    d => d.eventCode,
  ),
];

export const MOTION_EVENT_CODES = [
  ...INTERNAL_FILING_EVENTS['Motion'].map(entry => {
    return entry.eventCode;
  }),
];

export const MOTION_DOCUMENT_TYPES = INTERNAL_FILING_EVENTS['Motion'].map(
  entry => entry.documentType,
);

export const NOTICE_EVENT_CODES = [
  ...INTERNAL_FILING_EVENTS['Notice'].map(entry => {
    return entry.eventCode;
  }),
];

export const SIMULTANEOUS_DOCUMENT_EVENT_CODES = [
  ...EXTERNAL_FILING_EVENTS['Simultaneous Brief'].map(entry => {
    return entry.eventCode;
  }),
];

export const SERIATIM_DOCUMENT_EVENT_CODES = [
  ...EXTERNAL_FILING_EVENTS['Seriatim Brief'].map(entry => {
    return entry.eventCode;
  }),
];

export const BRIEF_EVENTCODES = [
  ...SIMULTANEOUS_DOCUMENT_EVENT_CODES,
  ...SERIATIM_DOCUMENT_EVENT_CODES,
];

export const AMICUS_BRIEF_EVENT_CODE = 'AMBR';
export const AMICUS_BRIEF_DOCUMENT_TYPE = 'Amicus Brief';
export const SIGNED_DOCUMENT_TYPES = {
  signedStipulatedDecision: {
    documentType: 'Stipulated Decision',
    eventCode: 'SDEC',
  },
};

export const POLICY_DATE_IMPACTED_EVENTCODES = [
  ...BRIEF_EVENTCODES,
  AMICUS_BRIEF_EVENT_CODE,
  SIGNED_DOCUMENT_TYPES.signedStipulatedDecision.eventCode,
  ...AMENDMENT_EVENT_CODES,
  'REDC',
  'SPML',
  'SUPM',
];

export const PUBLIC_SUPPORTING_EVENT_CODES_FOR_MOTIONS = ['BRF', 'MISP'];

export const PUBLIC_MOTION_OPPOSITION_AMENDED_CODES = [
  'AMAT',
  'ADMT',
  'REDC',
  'SPML',
  'SUPM',
];

export const PUBLIC_MOTION_RESPONSE_EVENT_CODES = [
  'NNOB',
  'NOB',
  'OBJE',
  'OBJN',
  'OPPO',
  'RSP',
];

export const SCENARIOS = [
  'Standard',
  'Nonstandard A',
  'Nonstandard B',
  'Nonstandard C',
  'Nonstandard D',
  'Nonstandard E',
  'Nonstandard F',
  'Nonstandard G',
  'Nonstandard H',
  'Nonstandard I',
  'Type A',
  'Type B',
  'Type C',
  'Type D',
  'Type E',
  'Type F',
  'Type G',
  'Type H',
  'Type I',
];

export const TRANSCRIPT_EVENT_CODE = 'TRAN';
export const CORRECTED_TRANSCRIPT_EVENT_CODE = 'CTRA';
export const REVISED_TRANSCRIPT_EVENT_CODE = 'RTRA';
export const DECISION_EVENT_CODE = 'DEC';

export const LODGED_EVENT_CODE = 'MISCL';

export const OBJECTIONS_OPTIONS_MAP = {
  YES: 'Yes',
  NO: 'No',
  UNKNOWN: 'Unknown',
};
export const OBJECTIONS_OPTIONS = [...Object.values(OBJECTIONS_OPTIONS_MAP)];

export const INTERNAL_DOCUMENT_TYPES_REQUIRING_OBJECTION = new Set([
  ...INTERNAL_FILING_EVENTS['Motion'].map(entry => {
    return entry.documentType;
  }),
  'Application to Take Deposition',
]);

const EXTERNAL_DOCUMENTS_REQUIRING_OBJECTION = [
  ...EXTERNAL_FILING_EVENTS['Motion'],
  EXTERNAL_FILING_EVENTS['Application'].find(doc => doc.eventCode === 'APLD')!,
];

export const EXTERNAL_DOCUMENT_TYPES_REQUIRING_OBJECTION = new Set(
  EXTERNAL_DOCUMENTS_REQUIRING_OBJECTION.map(doc => doc.documentType),
);

export const EXTERNAL_DOCUMENT_CODES_REQUIRING_OBJECTION = new Set(
  EXTERNAL_DOCUMENTS_REQUIRING_OBJECTION.map(doc => doc.eventCode),
);

export const CONTACT_CHANGE_DOCUMENT_TYPES = flatten(
  Object.values(EXTERNAL_FILING_EVENTS),
)
  .filter((d: Record<string, any>) => d.isContactChange)
  .map(d => d.documentType);

const TRACKED_DOCUMENT_TYPES = {
  application: {
    category: 'Application',
  },
  motion: {
    category: 'Motion',
  },
  orderToShowCause: {
    documentType: 'Order to Show Cause',
    eventCode: 'OSC',
  },
  proposedStipulatedDecision: {
    documentType: 'Proposed Stipulated Decision',
    eventCode: 'PSDE',
  },
};

const isTrackedDocumentCategory = doc =>
  [
    TRACKED_DOCUMENT_TYPES.application.category,
    TRACKED_DOCUMENT_TYPES.motion.category,
  ].includes(doc.category);

const getTrackedEventCodes = documentsArray =>
  documentsArray.filter(isTrackedDocumentCategory).map(doc => doc.eventCode);

const EXTERNAL_TRACKED_DOCUMENT_EVENT_CODES = getTrackedEventCodes(
  EXTERNAL_DOCUMENTS_ARRAY,
);
const INTERNAL_TRACKED_DOCUMENT_EVENT_CODES = getTrackedEventCodes(
  INTERNAL_DOCUMENTS_ARRAY,
);
export const TRACKED_DOCUMENT_TYPES_EVENT_CODES = union(
  EXTERNAL_TRACKED_DOCUMENT_EVENT_CODES,
  INTERNAL_TRACKED_DOCUMENT_EVENT_CODES,
  [
    TRACKED_DOCUMENT_TYPES.proposedStipulatedDecision.eventCode,
    TRACKED_DOCUMENT_TYPES.orderToShowCause.eventCode,
  ],
);

export const SINGLE_DOCKET_RECORD_ONLY_EVENT_CODES = flatten([
  ...Object.values(INTERNAL_FILING_EVENTS),
])
  .filter((internalEvent: Record<string, any>) => internalEvent.caseDecision)
  .map(x => x.eventCode);

export const ENTERED_AND_SERVED_EVENT_CODES = [
  'ODJ',
  'OD',
  'ODD',
  'OAD',
  'DEC',
  'SDEC',
];

export const NON_MULTI_DOCKETABLE_EVENT_CODES = [
  ...ENTERED_AND_SERVED_EVENT_CODES,
  ...SINGLE_DOCKET_RECORD_ONLY_EVENT_CODES,
];

export const MULTI_DOCKET_FILING_EVENT_CODES = flatten([
  ...Object.values(INTERNAL_FILING_EVENTS),
])
  .filter((internalEvent: Record<string, any>) => !internalEvent.caseDecision)
  .map(x => x.eventCode);

export const ORDER_RESPONSE_DOCUMENTS_ALLOWLIST = uniq(
  [...EXTERNAL_DOCUMENTS_ARRAY, ...INTERNAL_DOCUMENTS_ARRAY]
    .filter((doc: Record<string, any>) => doc.allowOrderResponse)
    .map(x => x.eventCode),
);

export const STAMPED_DOCUMENTS_ALLOWLIST = uniq(
  [...EXTERNAL_DOCUMENTS_ARRAY, ...INTERNAL_DOCUMENTS_ARRAY]
    .filter((doc: Record<string, any>) => doc.allowStamp)
    .map(x => x.eventCode),
);

export const STATUS_REPORT_ORDER_DOCUMENTS_ALLOWLIST = uniq(
  [...EXTERNAL_DOCUMENTS_ARRAY, ...INTERNAL_DOCUMENTS_ARRAY]
    .filter((doc: Record<string, any>) => doc.allowStatusReportOrder)
    .map(x => x.eventCode),
);

export const DOCKET_RECORD_FILTER_OPTIONS = {
  allDocuments: 'All documents',
  exhibits: 'Exhibits',
  motions: 'Motions',
  orders: 'Orders',
} as const;

export const PUBLIC_DOCKET_RECORD_FILTER_OPTIONS = omit(
  DOCKET_RECORD_FILTER_OPTIONS,
  ['exhibits'],
);

export type PUBLIC_DOCKET_RECORD_FILTER =
  (typeof PUBLIC_DOCKET_RECORD_FILTER_OPTIONS)[keyof typeof PUBLIC_DOCKET_RECORD_FILTER_OPTIONS];

export const INITIAL_DOCUMENT_TYPES = {
  applicationForWaiverOfFilingFee: {
    documentTitle: 'Application for Waiver of Filing Fee',
    documentType: 'Application for Waiver of Filing Fee',
    eventCode: 'APW',
    tabTitle: 'APW',
    sort: 5,
    fileName: 'applicationForWaiverOfFilingFeeFile',
  },
  corporateDisclosure: {
    documentTitle: 'Corporate Disclosure Statement',
    documentType: 'Corporate Disclosure Statement',
    eventCode: 'DISC',
    tabTitle: 'CDS',
    sort: 4,
    fileName: 'corporateDisclosureFile',
  },
  petition: {
    documentTitle: 'Petition',
    documentType: 'Petition',
    eventCode: 'P',
    tabTitle: 'Petition',
    sort: 0,
    fileName: 'petitionFile',
  },
  requestForPlaceOfTrial: {
    documentTitle: 'Request for Place of Trial at [Place]',
    documentType: 'Request for Place of Trial',
    eventCode: 'RQT',
    tabTitle: 'RQT',
    sort: 3,
    fileName: 'requestForPlaceOfTrialFile',
  },
  stin: {
    documentType: 'Statement of Taxpayer Identification',
    eventCode: 'STIN',
    sort: 1,
    tabTitle: 'STIN',
    fileName: 'stinFile',
  },
  attachmentToPetition: {
    documentTitle: 'Attachment to Petition',
    documentType: 'Attachment to Petition',
    eventCode: 'ATP',
    tabTitle: 'ATP',
    sort: 2,
    fileName: 'attachmentToPetitionFile',
  },
} as const;

export const INITIAL_DOCUMENT_TYPES_FILE_MAP = {
  applicationForWaiverOfFilingFee: 'applicationForWaiverOfFilingFeeFile',
  corporateDisclosure: 'corporateDisclosureFile',
  petition: 'petitionFile',
  requestForPlaceOfTrial: 'requestForPlaceOfTrialFile',
  stin: 'stinFile',
  attachmentToPetition: 'attachmentToPetitionFile',
};

export const INITIAL_DOCUMENT_TYPES_MAP = {
  applicationForWaiverOfFilingFeeFile:
    INITIAL_DOCUMENT_TYPES.applicationForWaiverOfFilingFee.documentType,
  attachmentToPetitionFile:
    INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
  corporateDisclosureFile:
    INITIAL_DOCUMENT_TYPES.corporateDisclosure.documentType,
  petitionFile: INITIAL_DOCUMENT_TYPES.petition.documentType,
  requestForPlaceOfTrialFile:
    INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.documentType,
  stinFile: INITIAL_DOCUMENT_TYPES.stin.documentType,
};

export const SPTO_DOCUMENT = COURT_ISSUED_EVENT_CODES.find(
  doc => doc.eventCode === 'SPTO',
)!;

export const SPOS_DOCUMENT = COURT_ISSUED_EVENT_CODES.find(
  doc => doc.eventCode === 'SPOS',
)!;

export const SSO_DOCUMENT = COURT_ISSUED_EVENT_CODES.find(
  doc => doc.eventCode === 'SSO',
)!;

export const NAJ_DOCUMENT = COURT_ISSUED_EVENT_CODES.find(
  doc => doc.eventCode === 'NAJ',
)!;

export const REPORTING_CALENDAR_DEADLINE_DESCRIPTION = 'PTMs Due';

export const AUTO_GENERATED_STATUS_REPORT_ORDER_DESCRIPTIONS = {
  statusReport: 'Status Report Due',
  statusReportStipulatedDecision:
    'Status Report or Proposed Stipulated Decision Due',
};

const AUTO_GENERATED_DEADLINE_DOCUMENT_TYPES_WITH_NAMES = {
  orderForFilingFee: {
    content:
      '&nbsp;&nbsp;&nbsp;&nbsp;The Court’s $60.00 filing fee for this case has not been paid. Accordingly, it is <br/><br/> &nbsp;&nbsp;&nbsp;&nbsp;ORDERED that, on or before [TODAY_PLUS_30], petitioner(s) shall pay the Court’s filing fee of $60.00, or this case may be dismissed. Waiver of the filing fee requires an affidavit or declaration containing specific financial information regarding the inability to make such payment. An Application for Waiver of Filing Fee form is available under “Case Related Forms” on the Court’s website at www.ustaxcourt.gov/case_related_forms.html. The Court will consider whether to waive the filing fee upon receipt of such information from petitioner(s). Failure to pay the Court’s $60.00 filing fee or submit an Application for Waiver of Filing Fee on or before [TODAY_PLUS_30], may result in dismissal of this case.',
    documentType: ORDER_TYPES.find(order => order.eventCode === 'OF')!
      .documentType,
    eventCode: 'OF',
    documentTitle: 'Order',
    deadlineDescription: 'Filing Fee Due',
  },
  orderForAmendedPetition: {
    content:
      '&nbsp;&nbsp;&nbsp;&nbsp;The Court filed on [FILED_DATE], a document as the petition of the above-named petitioner(s) at the docket number indicated. That docket number MUST appear on all documents and papers subsequently sent to the Court for filing or otherwise. The document did not comply with the Rules of the Court as to the form and content of a proper petition. <br/><br/>&nbsp;&nbsp;&nbsp;&nbsp;Accordingly, it is <br/><br/>&nbsp;&nbsp;&nbsp;&nbsp;ORDERED that on or before [ORDER_PLUS_60], petitioner(s) shall file a proper amended petition. If, by [ORDER_PLUS_60], petitioner(s) do not file an Amended Petition, the case will be dismissed or other action taken as the Court deems appropriate.',
    documentType: ORDER_TYPES.find(order => order.eventCode === 'OAP')!
      .documentType,
    eventCode: 'OAP',
    documentTitle: 'Order',
    deadlineDescription: 'Amended Petition Due',
  },
  orderForAmendedPetitionAndFilingFee: {
    content: `&nbsp;&nbsp;&nbsp;&nbsp;The Court filed on [FILED_DATE], a document as the petition of the above-named
      petitioner(s) at the docket number indicated. That docket number MUST appear on all documents
      and papers subsequently sent to the Court for filing or otherwise. The document did not comply with
      the Rules of the Court as to the form and content of a proper petition. The filing fee was not paid.<br/>
      <br/>
      &nbsp;&nbsp;&nbsp;&nbsp;Accordingly, it is<br/>
      <br/>
      &nbsp;&nbsp;&nbsp;&nbsp;ORDERED that on or before [ORDER_PLUS_30], petitioner(s) shall file a proper
      amended petition and pay the $60.00 filing fee. Waiver of the filing fee requires an affidavit
      containing specific financial information regarding the inability to make such payment. An
      Application for Waiver of Filing Fee and Affidavit form is available under "Case Related Forms" on
      the Court's website at www.ustaxcourt.gov/case_related_forms.html.<br/>
      <br/>
      If, by [ORDER_PLUS_30], petitioner(s) do not file an Amended Petition and either pay the Court's
      $60.00 filing fee or submit an Application for Waiver of the Filing Fee, the case will be dismissed or
      other action taken as the Court deems appropriate.`,
    documentType: ORDER_TYPES.find(order => order.eventCode === 'OAPF')!
      .documentType,
    eventCode: 'OAPF',
    documentTitle: 'Order',
    deadlineDescription: 'AP & Fee Due',
  },
};

export const SYSTEM_GENERATED_DOCUMENT_TYPES = {
  noticeOfAttachmentsInNatureOfEvidence: {
    eventCode: 'NOT',
    content:
      '&nbsp;&nbsp;&nbsp;&nbsp;Certain documents attached to the Petition that you filed with this Court appear to be in the nature of evidence. Please be advised that these documents have not been received into evidence by the Court. You may offer evidentiary materials to the Court at the time of trial.',
    documentType: ORDER_TYPES.find(order => order.eventCode === 'NOT')!
      .documentType,
    documentTitle: 'Notice of Attachments in the Nature of Evidence',
  },
  orderDesignatingPlaceOfTrial: {
    content: `&nbsp;&nbsp;&nbsp;&nbsp;The Court filed on [FILED_DATE], a petition for petitioner(s) to commence the above referenced case.  Because the Request for Place of Trial was not submitted with the Petition, the Court will designate the place of trial for this case. If petitioner(s) wishes to designate a place of trial other than the place of trial designated by the Court below, petitioner(s) may file a Motion to Change Place of Trial and designate therein a place of trial at which this Court tries[PROCEDURE_TYPE] tax cases (any city on the Request for Place of Trial form which is available under “Case Related Forms” on the Court’s website at www.ustaxcourt.gov/case_related_forms.html).<br/><br/>&nbsp;&nbsp;&nbsp;&nbsp;Accordingly, it is
    <br/><br/>&nbsp;&nbsp;&nbsp;&nbsp;ORDERED that <span style="color: red;">TRIAL_LOCATION</span> is designated as the place of trial in this case.`,
    documentType: ORDER_TYPES.find(order => order.eventCode === 'O')!
      .documentType,
    eventCode: 'O',
    documentTitle: 'Order',
  },
  orderPetitionersToShowCause: {
    content: `&nbsp;&nbsp;&nbsp;&nbsp;The petition commencing the above-docketed matter was filed on [FILED_DATE]. In that document,
      petitioners elected to have this deficiency case conducted under the small tax case procedures. However, a review
      of the record shows that the amount in dispute for one or more taxable years exceeds $50,000. The small tax case
      procedures are only applicable to deficiency cases in which the amount in dispute for each taxable year is
      $50,000 or less. <u>See</u> section 7463(a)(1), Internal Revenue Code; Rules 170 and 171, Tax Court Rules of Practice
      and Procedure.
      <br/><br/>&nbsp;&nbsp;&nbsp;&nbsp;Upon due consideration and for cause, it is
      <br/><br/>&nbsp;&nbsp;&nbsp;&nbsp;ORDERED that, on or before [ORDER_DATE_PLUS_60] petitioners shall show cause in writing why
      the Court should not issue an Order directing that the small tax case designation be removed in this case and the
      proceedings not be conducted under the Small Tax Case Rules.`,
    documentType: ORDER_TYPES.find(order => order.eventCode === 'OSCP')!
      .documentType,
    eventCode: 'OSCP',
    // Title for PDF only
    documentTitle: 'Order to Show Cause',
  },
  noticeOfDocketChange: {
    documentTitle: 'Notice of Docket Change for Docket Entry No. [Index]',
    documentType: 'Notice of Docket Change',
    eventCode: 'NODC',
  },
  noticeOfChangeToRemoteProceeding: {
    documentTitle: 'Notice of Change to Remote Proceeding',
    documentType: 'Notice of Change to Remote Proceeding',
    eventCode: 'NORP',
  },
  noticeOfChangeToInPersonProceeding: {
    documentTitle: 'Notice of Change to In Person Proceeding',
    documentType: 'Notice of Change to In Person Proceeding',
    eventCode: 'NOIP',
  },
  noticeOfChangeOfTrialLocation: {
    documentTitle: 'Notice of Change of Trial Location',
    documentType: 'Notice of Change of Trial Location',
    eventCode: 'NCTL',
  },
  noticeOfChangeOfTrialStartDate: {
    documentTitle: 'Notice of Change of Trial Date',
    documentType: 'Notice of Change of Trial Date',
    eventCode: 'NOT',
  },
  noticeOfTrial: {
    documentTitle: 'Notice of Trial on [Date] at [Time]',
    documentType: 'Notice of Trial',
    eventCode: 'NTD',
  },
  noticeOfReceiptOfPetition: {
    documentTitle: 'Notice of Receipt of Petition',
    documentType: 'Notice of Receipt of Petition',
    eventCode: 'NOTR',
  },
  standingPretrialOrderForSmallCase: {
    documentTitle: SPOS_DOCUMENT.documentTitle,
    documentType: SPOS_DOCUMENT.documentType,
    eventCode: SPOS_DOCUMENT.eventCode,
  },
  standingPretrialOrder: {
    documentTitle: SPTO_DOCUMENT.documentTitle,
    documentType: SPTO_DOCUMENT.documentType,
    eventCode: SPTO_DOCUMENT.eventCode,
  },
  standingSchedulingOrder: {
    documentTitle: SSO_DOCUMENT.documentTitle,
    documentType: SSO_DOCUMENT.documentType,
    eventCode: SSO_DOCUMENT.eventCode,
  },
  noticeOfAssignmentOfJudge: {
    documentTitle: NAJ_DOCUMENT.documentTitle,
    documentType: NAJ_DOCUMENT.documentType,
    eventCode: NAJ_DOCUMENT.eventCode,
  },
  noticeOfChangeOfTrialJudge: {
    documentTitle: 'Notice of Change of Trial Judge',
    documentType: 'Notice of Change of Trial Judge',
    eventCode: 'NOT',
  },
  ...AUTO_GENERATED_DEADLINE_DOCUMENT_TYPES_WITH_NAMES,
};

export type InternalDocketEntryEditDocumentType = Pick<
  InternalFilingEvent,
  'documentTitle' | 'documentType' | 'eventCode'
> &
  Partial<InternalFilingEvent> & {
    label: string;
    value: string;
  };

export const INTERNAL_DOCKET_ENTRY_EDIT_FORM_DOCUMENT_TYPES: InternalDocketEntryEditDocumentType[] =
  [
    ...INTERNAL_DOCUMENTS_ARRAY,
    SYSTEM_GENERATED_DOCUMENT_TYPES.noticeOfReceiptOfPetition,
  ].map(doc => ({
    ...doc,
    label: doc.documentType,
    value: doc.eventCode,
  }));

export const AUTO_GENERATED_DEADLINE_DOCUMENT_TYPES = flatten(
  Object.values(AUTO_GENERATED_DEADLINE_DOCUMENT_TYPES_WITH_NAMES),
);

export const PROPOSED_STIPULATED_DECISION_EVENT_CODE = flatten(
  Object.values(EXTERNAL_FILING_EVENTS),
).find(d => d.documentType === 'Proposed Stipulated Decision')!.eventCode;
export const STIPULATED_DECISION_EVENT_CODE = COURT_ISSUED_EVENT_CODES.find(
  d => d.documentType === 'Stipulated Decision',
)!.eventCode;

export const PRACTITIONER_ASSOCIATION_DOCUMENT_TYPES_MAP = [
  {
    documentType: 'Entry of Appearance',
    documentTitle: 'Entry of Appearance',
    eventCode: 'EA',
    allowImmediateAssociation: true,
    filedByPractitioner: true,
  },
  {
    documentType: 'Limited Entry of Appearance',
    documentTitle: 'Limited Entry of Appearance',
    eventCode: 'LEA',
    allowImmediateAssociation: true,
    filedByPractitioner: true,
  },
  {
    documentType: 'Substitution of Counsel',
    documentTitle: 'Substitution of Counsel',
    eventCode: 'SOC',
    allowImmediateAssociation: true,
    filedByPractitioner: true,
  },
  {
    documentType: 'Notice of Intervention',
    documentTitle: 'Notice of Intervention',
    eventCode: 'NOI',
    allowImmediateAssociation: false,
    filedByPractitioner: true,
  },
  {
    documentType: 'Motion to Substitute Parties and Change Caption',
    documentTitle: 'Motion to Substitute Parties and Change Caption',
    eventCode: 'M107',
    allowImmediateAssociation: false,
  },
  {
    documentType: 'Notice of Election to Participate',
    documentTitle: 'Notice of Election to Participate',
    eventCode: 'NOEP',
    allowImmediateAssociation: false,
    filedByPractitioner: true,
  },
  {
    documentType: 'Notice of Election to Intervene',
    documentTitle: 'Notice of Election to Intervene',
    eventCode: 'NOEI',
    allowImmediateAssociation: false,
    filedByPractitioner: true,
  },
];

export const PRACTITIONER_ASSOCIATION_DOCUMENT_TYPES =
  PRACTITIONER_ASSOCIATION_DOCUMENT_TYPES_MAP.map(d => d.documentType);

export const IMMEDIATE_ASSOCIATION_EVENT_CODES =
  PRACTITIONER_ASSOCIATION_DOCUMENT_TYPES_MAP.filter(
    d => d.allowImmediateAssociation,
  ).map(d => d.eventCode);

export const PAY_GOV_METHOD = 'Pay.gov';

export const PAYMENT_STATUS = {
  PAID: 'Paid',
  UNPAID: 'Not paid',
  WAIVED: 'Waived',
  PENDING: 'Pending',
};
export type PaymentStatusTypes =
  (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_FILING_FEE_ORIGIN = {
  DASHBOARD: 'dashboard',
  PETITION: 'petition',
} as const;

export type PaymentFilingFeeOrigin =
  (typeof PAYMENT_FILING_FEE_ORIGIN)[keyof typeof PAYMENT_FILING_FEE_ORIGIN];

export const PROCEDURE_TYPES_MAP = {
  regular: 'Regular',
  small: 'Small',
} as const;

export type ProcedureType =
  (typeof PROCEDURE_TYPES_MAP)[keyof typeof PROCEDURE_TYPES_MAP];

export const PROCEDURE_TYPES = [
  PROCEDURE_TYPES_MAP.regular,
  PROCEDURE_TYPES_MAP.small,
]; // This is the order that they appear in the UI

export const STATUS_TYPES_WITH_ASSOCIATED_JUDGE = [
  CASE_STATUS_TYPES.assignedCase,
  CASE_STATUS_TYPES.assignedMotion,
  CASE_STATUS_TYPES.cav,
  CASE_STATUS_TYPES.jurisdictionRetained,
  CASE_STATUS_TYPES.rule155,
  CASE_STATUS_TYPES.submitted,
  CASE_STATUS_TYPES.submittedRule122,
];

export const STATUS_TYPES_MANUAL_UPDATE = [
  CASE_STATUS_TYPES.assignedCase,
  CASE_STATUS_TYPES.assignedMotion,
  CASE_STATUS_TYPES.cav,
  CASE_STATUS_TYPES.closed,
  CASE_STATUS_TYPES.closedDismissed,
  CASE_STATUS_TYPES.generalDocket,
  CASE_STATUS_TYPES.generalDocketReadyForTrial,
  CASE_STATUS_TYPES.jurisdictionRetained,
  CASE_STATUS_TYPES.onAppeal,
  CASE_STATUS_TYPES.rule155,
  CASE_STATUS_TYPES.submitted,
  CASE_STATUS_TYPES.submittedRule122,
];

export const ANSWER_DOCUMENT_CODES = [
  'A',
  'AAAP',
  'AAPN',
  'AATP',
  'AATS',
  'AATT',
  'APA',
  'ASAP',
  'ASUP',
  'ATAP',
  'ATSP',
];

export const CASE_CAPTION_POSTFIX =
  'v. Commissioner of Internal Revenue, Respondent';

export const AUTOMATIC_BLOCKED_REASONS = {
  dueDate: 'Due Date',
  pending: 'Pending Item',
  pendingAndDueDate: 'Pending Item and Due Date',
} as const;

export type AutomaticBlockedReasons =
  (typeof AUTOMATIC_BLOCKED_REASONS)[keyof typeof AUTOMATIC_BLOCKED_REASONS];

export const CUSTOM_CASE_REPORT_PAGE_SIZE = 100;

export const CASE_TYPES_MAP = {
  cdp: 'CDP (Lien/Levy)',
  deficiency: 'Deficiency',
  djExemptOrg: 'Declaratory Judgment (Exempt Organization)',
  djRetirementPlan: 'Declaratory Judgment (Retirement Plan)',
  disclosure: 'Disclosure',
  innocentSpouse: 'Innocent Spouse',
  interestAbatement: 'Interest Abatement',
  other: 'Other',
  partnershipSection1101: 'Partnership (BBA Section 1101)',
  partnershipSection6226: 'Partnership (Section 6226)',
  partnershipSection6228: 'Partnership (Section 6228)',
  passport: 'Passport',
  whistleblower: 'Whistleblower',
  workerClassification: 'Worker Classification',
} as const;

export const CASE_TYPES = Object.values(CASE_TYPES_MAP);
export type CaseType = (typeof CASE_TYPES_MAP)[keyof typeof CASE_TYPES_MAP];

export const CASE_TYPE_DESCRIPTIONS_WITH_IRS_NOTICE = {
  [CASE_TYPES_MAP.deficiency]: 'Notice of Deficiency',
  [CASE_TYPES_MAP.cdp]: 'Notice of Determination Concerning Collection Action',
  [CASE_TYPES_MAP.innocentSpouse]:
    'Notice of Determination Concerning Relief From Joint and Several Liability Under Section 6015',
  Disclosure1: 'Notice of Intention to Disclose',
  Disclosure2:
    'Notice - We Are Going To Make Your Determination Letter Available for Public Inspection',
  [CASE_TYPES_MAP.partnershipSection6226]:
    'Readjustment of Partnership Items Code Section 6226',
  [CASE_TYPES_MAP.partnershipSection6228]:
    'Adjustment of Partnership Items Code Section 6228',
  [CASE_TYPES_MAP.partnershipSection1101]:
    'Partnership Action Under BBA Section 1101',
  [CASE_TYPES_MAP.whistleblower]:
    'Notice of Determination Under Section 7623 Concerning Whistleblower Action',
  [CASE_TYPES_MAP.workerClassification]:
    'Notice of Determination of Worker Classification',
  [CASE_TYPES_MAP.passport]:
    'Notice of Certification of Your Seriously Delinquent Federal Tax Debt to the Department of State',
  [CASE_TYPES_MAP.interestAbatement]:
    'Notice of Final Determination for Full or Partial Disallowance of Interest Abatement Claim',
  [CASE_TYPES_MAP.other]: 'Other',
};

export const CASE_TYPE_DESCRIPTIONS_WITHOUT_IRS_NOTICE = {
  [CASE_TYPES_MAP.deficiency]: 'Deficiency',
  [CASE_TYPES_MAP.cdp]: 'Collection (Lien/Levy)',
  [CASE_TYPES_MAP.passport]: 'Passport',
  [CASE_TYPES_MAP.innocentSpouse]: 'Innocent Spouse',
  [CASE_TYPES_MAP.whistleblower]: 'Whistleblower',
  [CASE_TYPES_MAP.workerClassification]: 'Worker Classification',
  [CASE_TYPES_MAP.djRetirementPlan]: 'Declaratory Judgment (Retirement Plan)',
  [CASE_TYPES_MAP.djExemptOrg]: 'Declaratory Judgment (Exempt Organization)',
  [CASE_TYPES_MAP.disclosure]: 'Disclosure',
  [CASE_TYPES_MAP.interestAbatement]:
    'Interest Abatement - Failure of IRS to Make Final Determination Within 180 Days After Claim for Abatement',
  [CASE_TYPES_MAP.other]: 'Other',
};

export const ROLES = {
  adc: 'adc',
  admin: 'admin',
  admissionsClerk: 'admissionsclerk',
  caseServicesSupervisor: 'caseServicesSupervisor',
  chambers: 'chambers',
  clerkOfCourt: 'clerkofcourt',
  docketClerk: 'docketclerk',
  floater: 'floater',
  general: 'general',
  inactivePractitioner: 'inactivePractitioner',
  irsPractitioner: 'irsPractitioner',
  irsSuperuser: 'irsSuperuser',
  judge: 'judge',
  legacyJudge: 'legacyJudge',
  petitioner: 'petitioner',
  petitionsClerk: 'petitionsclerk',
  privatePractitioner: 'privatePractitioner',
  reportersOffice: 'reportersOffice',
  trialClerk: 'trialclerk',
  zendesk: 'zendesk',
} as const;
export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ACCOUNT_STATUS = {
  active: 'active',
  inactive: 'inactive',
};
export type AccountStatus =
  (typeof ACCOUNT_STATUS)[keyof typeof ACCOUNT_STATUS];

// this isn't a real role someone can login with, which is why
// it's a separate constant.
export const SYSTEM_ROLE = 'System';

export const FILING_TYPES_DICT = {
  MYSELF: 'Myself',
  MYSELF_AND_SPOUSE: 'Myself and my spouse',
  BUSINESS: 'A business',
  OTHER: 'Other',
  PETITIONER: 'Individual petitioner',
  PETITIONER_SPOUSE: 'Petitioner and spouse',
};

export const FILING_TYPES = {
  [ROLES.petitioner]: [
    FILING_TYPES_DICT.MYSELF,
    FILING_TYPES_DICT.MYSELF_AND_SPOUSE,
    FILING_TYPES_DICT.BUSINESS,
    FILING_TYPES_DICT.OTHER,
  ],
  [ROLES.privatePractitioner]: [
    FILING_TYPES_DICT.PETITIONER,
    FILING_TYPES_DICT.PETITIONER_SPOUSE,
    FILING_TYPES_DICT.BUSINESS,
    FILING_TYPES_DICT.OTHER,
  ],
} as const;

export type FilingType =
  | (typeof FILING_TYPES)['petitioner'][number]
  | (typeof FILING_TYPES)['privatePractitioner'][number];

export const ANSWER_CUTOFF_AMOUNT_IN_DAYS = 45;

export const ANSWER_CUTOFF_UNIT = 'days';

export const COUNTRY_TYPES = {
  DOMESTIC: 'domestic',
  INTERNATIONAL: 'international',
} as const;
export type CountryTypes = (typeof COUNTRY_TYPES)[keyof typeof COUNTRY_TYPES];

export const US_STATES = {
  AK: 'Alaska',
  AL: 'Alabama',
  AR: 'Arkansas',
  AZ: 'Arizona',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DC: 'District of Columbia',
  DE: 'Delaware',
  FL: 'Florida',
  GA: 'Georgia',
  HI: 'Hawaii',
  IA: 'Iowa',
  ID: 'Idaho',
  IL: 'Illinois',
  IN: 'Indiana',
  KS: 'Kansas',
  KY: 'Kentucky',
  LA: 'Louisiana',
  MA: 'Massachusetts',
  MD: 'Maryland',
  ME: 'Maine',
  MI: 'Michigan',
  MN: 'Minnesota',
  MO: 'Missouri',
  MS: 'Mississippi',
  MT: 'Montana',
  NC: 'North Carolina',
  ND: 'North Dakota',
  NE: 'Nebraska',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NM: 'New Mexico',
  NV: 'Nevada',
  NY: 'New York',
  OH: 'Ohio',
  OK: 'Oklahoma',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  SD: 'South Dakota',
  TN: 'Tennessee',
  TX: 'Texas',
  UT: 'Utah',
  VA: 'Virginia',
  VT: 'Vermont',
  WA: 'Washington',
  WI: 'Wisconsin',
  WV: 'West Virginia',
  WY: 'Wyoming',
} as const;

// State abbreviations ordered by full state name, for dropdowns that present a
// sorted list. US_STATES itself stays keyed by abbreviation so lookups and the
// validation lists built from its keys are unaffected.
export const US_STATES_SORTED = (
  Object.keys(US_STATES) as (keyof typeof US_STATES)[]
).sort((firstState, secondState) =>
  US_STATES[firstState].localeCompare(US_STATES[secondState]),
);

export const US_STATES_OTHER = {
  AA: 'Armed Forces Americas',
  AE: 'Armed Forces Europe',
  AP: 'Armed Forces Pacific',
  AS: 'American Samoa',
  FM: 'Federated States of Micronesia',
  GU: 'Guam',
  MH: 'Marshall Islands',
  MP: 'Northern Mariana Islands',
  PR: 'Puerto Rico',
  PW: 'Palau',
  VI: 'Virgin Islands',
} as const;

export const US_STATES_OTHER_SORTED = (
  Object.keys(US_STATES_OTHER) as (keyof typeof US_STATES_OTHER)[]
).sort((firstState, secondState) =>
  US_STATES_OTHER[firstState].localeCompare(US_STATES_OTHER[secondState]),
);

export const ALL_STATE_OPTIONS = {
  ...US_STATES,
  ...US_STATES_OTHER,
  Other: 'Other',
};

export type AbbreviatedStates =
  keyof typeof US_STATES | keyof typeof US_STATES_OTHER;

export const NOT_AVAILABLE_OPTION = 'N/A';
export const STATE_NOT_AVAILABLE = NOT_AVAILABLE_OPTION;

export const PARTY_TYPES = {
  conservator: 'Conservator',
  corporation: 'Corporation',
  custodian: 'Custodian',
  donor: 'Donor',
  estate: 'Estate with an executor/personal representative/fiduciary/etc.',
  estateWithoutExecutor:
    'Estate without an executor/personal representative/fiduciary/etc.',
  guardian: 'Guardian',
  nextFriendForIncompetentPerson:
    'Next friend for a legally incompetent person (without a guardian, conservator, or other like fiduciary)',
  nextFriendForMinor:
    'Next friend for a minor (without a guardian, conservator, or other like fiduciary)',
  partnershipAsTaxMattersPartner: 'Partnership (as the Tax Matters Partner)',
  partnershipBBA: 'Partnership (as a partnership representative under BBA)',
  partnershipOtherThanTaxMatters:
    'Partnership (as a partner other than Tax Matters Partner)',
  petitioner: 'Petitioner',
  petitionerDeceasedSpouse: 'Petitioner & deceased spouse',
  petitionerSpouse: 'Petitioner & spouse',
  survivingSpouse: 'Surviving spouse',
  transferee: 'Transferee',
  trust: 'Trust',
} as const;
export type PartyType = (typeof PARTY_TYPES)[keyof typeof PARTY_TYPES];

export const BUSINESS_TYPES = {
  corporation: PARTY_TYPES.corporation,
  partnershipAsTaxMattersPartner: PARTY_TYPES.partnershipAsTaxMattersPartner,
  partnershipBBA: PARTY_TYPES.partnershipBBA,
  partnershipOtherThanTaxMatters: PARTY_TYPES.partnershipOtherThanTaxMatters,
};

export const ESTATE_TYPES = {
  estate: PARTY_TYPES.estate,
  estateWithoutExecutor: PARTY_TYPES.estateWithoutExecutor,
  trust: PARTY_TYPES.trust,
};

export const OTHER_TYPES = {
  conservator: PARTY_TYPES.conservator,
  custodian: PARTY_TYPES.custodian,
  guardian: PARTY_TYPES.guardian,
  nextFriendForIncompetentPerson: PARTY_TYPES.nextFriendForIncompetentPerson,
  nextFriendForMinor: PARTY_TYPES.nextFriendForMinor,
};

export const CONTACT_TYPES = {
  intervenor: 'intervenor',
  otherFiler: 'otherFilers', // TODO 8135: This can be deleted once 0033 migration script has run on all ENVs
  otherPetitioner: 'otherPetitioner',
  otherPetitioners: 'otherPetitioners', // TODO 8135: This can be deleted once 0033 migration script has run on all ENVs
  participant: 'participant',
  petitioner: 'petitioner',
  primary: 'primary',
  secondary: 'secondary',
};

export const CONTACT_TYPE_TITLES = {
  intervenor: 'Intervenor',
  petitioner: 'Petitioner',
  otherFilers: 'Petitioner',
  otherPetitioner: 'Petitioner',
  participant: 'Participant',
  primary: 'Petitioner',
  secondary: 'Petitioner',
};

export const PETITIONER_CONTACT_TYPES = [
  CONTACT_TYPES.primary,
  CONTACT_TYPES.secondary,
  CONTACT_TYPES.otherPetitioner,
];

export const COMMON_CITIES = [
  { city: 'Birmingham', state: 'Alabama' },
  { city: 'Mobile', state: 'Alabama' },
  { city: 'Anchorage', state: 'Alaska' },
  { city: 'Phoenix', state: 'Arizona' },
  { city: 'Little Rock', state: 'Arkansas' },
  { city: 'Los Angeles', state: 'California' },
  { city: 'Sacramento', state: 'California' },
  { city: 'San Diego', state: 'California' },
  { city: 'San Francisco', state: 'California' },
  { city: 'Denver', state: 'Colorado' },
  { city: 'Hartford', state: 'Connecticut' },
  { city: 'Washington', state: 'District of Columbia' },
  { city: 'Jacksonville', state: 'Florida' },
  { city: 'Miami', state: 'Florida' },
  { city: 'Orlando', state: 'Florida' },
  { city: 'Tampa', state: 'Florida' },
  { city: 'Atlanta', state: 'Georgia' },
  { city: 'Honolulu', state: 'Hawaii' },
  { city: 'Boise', state: 'Idaho' },
  { city: 'Chicago', state: 'Illinois' },
  { city: 'Indianapolis', state: 'Indiana' },
  { city: 'Des Moines', state: 'Iowa' },
  { city: 'Louisville', state: 'Kentucky' },
  { city: 'New Orleans', state: 'Louisiana' },
  { city: 'Baltimore', state: 'Maryland' },
  { city: 'Boston', state: 'Massachusetts' },
  { city: 'Detroit', state: 'Michigan' },
  { city: 'St. Paul', state: 'Minnesota' },
  { city: 'Jackson', state: 'Mississippi' },
  { city: 'Kansas City', state: 'Missouri' },
  { city: 'St. Louis', state: 'Missouri' },
  { city: 'Helena', state: 'Montana' },
  { city: 'Omaha', state: 'Nebraska' },
  { city: 'Las Vegas', state: 'Nevada' },
  { city: 'Reno', state: 'Nevada' },
  { city: 'Newark', state: 'New Jersey' },
  { city: 'Albuquerque', state: 'New Mexico' },
  { city: 'Buffalo', state: 'New York' },
  { city: 'New York City', state: 'New York' },
  { city: 'Charlotte', state: 'North Carolina' },
  { city: 'Winston-Salem', state: 'North Carolina' },
  { city: 'Cincinnati', state: 'Ohio' },
  { city: 'Cleveland', state: 'Ohio' },
  { city: 'Columbus', state: 'Ohio' },
  { city: 'Oklahoma City', state: 'Oklahoma' },
  { city: 'Portland', state: 'Oregon' },
  { city: 'Philadelphia', state: 'Pennsylvania' },
  { city: 'Pittsburgh', state: 'Pennsylvania' },
  { city: 'Columbia', state: 'South Carolina' },
  { city: 'Knoxville', state: 'Tennessee' },
  { city: 'Memphis', state: 'Tennessee' },
  { city: 'Nashville', state: 'Tennessee' },
  { city: 'Austin', state: 'Texas' },
  { city: 'Dallas', state: 'Texas' },
  { city: 'El Paso', state: 'Texas' },
  { city: 'Houston', state: 'Texas' },
  { city: 'Lubbock', state: 'Texas' },
  { city: 'San Antonio', state: 'Texas' },
  { city: 'Salt Lake City', state: 'Utah' },
  { city: 'Richmond', state: 'Virginia' },
  { city: 'Seattle', state: 'Washington' },
  { city: 'Spokane', state: 'Washington' },
  { city: 'Charleston', state: 'West Virginia' },
  { city: 'Milwaukee', state: 'Wisconsin' },
];

export const SMALL_CITIES = [
  { city: 'Fresno', state: 'California' },
  { city: 'Tallahassee', state: 'Florida' },
  { city: 'Pocatello', state: 'Idaho' },
  { city: 'Peoria', state: 'Illinois' },
  { city: 'Wichita', state: 'Kansas' },
  { city: 'Shreveport', state: 'Louisiana' },
  { city: 'Portland', state: 'Maine' },
  { city: 'Billings', state: 'Montana' },
  { city: 'Albany', state: 'New York' },
  { city: 'Syracuse', state: 'New York' },
  { city: 'Bismarck', state: 'North Dakota' },
  { city: 'Aberdeen', state: 'South Dakota' },
  { city: 'Burlington', state: 'Vermont' },
  { city: 'Roanoke', state: 'Virginia' },
  { city: 'Cheyenne', state: 'Wyoming' },
  ...COMMON_CITIES,
];

export const TRIAL_CITIES = {
  ALL: SMALL_CITIES,
  REGULAR: COMMON_CITIES,
  SMALL: SMALL_CITIES,
};

export const LEGACY_TRIAL_CITIES = [
  { city: 'Biloxi', state: 'Mississippi' },
  { city: 'Huntington', state: 'West Virginia' },
  { city: 'Maui', state: 'Hawaii' },
  { city: 'Missoula', state: 'Montana' },
  { city: 'Pasadena', state: 'California' },
  { city: 'Tulsa', state: 'Oklahoma' },
  { city: 'Westbury', state: 'New York' },
];

export const TRIAL_CITY_STRINGS = SMALL_CITIES.map(
  trialLocation => `${trialLocation.city}, ${trialLocation.state}`,
);

export const REGULAR_TRIAL_CITY_STRINGS = COMMON_CITIES.map(
  trialLocation => `${trialLocation.city}, ${trialLocation.state}`,
);

export const LEGACY_TRIAL_CITY_STRINGS = LEGACY_TRIAL_CITIES.map(
  trialLocation => `${trialLocation.city}, ${trialLocation.state}`,
);

export const NEW_TRIAL_CITY_STRINGS: readonly string[] = [
  'Austin, Texas',
  'Charlotte, North Carolina',
  'Newark, New Jersey',
  'Orlando, Florida',
  'Sacramento, California',
];

export const SESSION_TERMS_DICT = {
  WINTER: 'Winter',
  FALL: 'Fall',
  SPRING: 'Spring',
  SUMMER: 'Summer',
} as const;

export const SESSION_TERMS = [
  SESSION_TERMS_DICT.WINTER,
  SESSION_TERMS_DICT.FALL,
  SESSION_TERMS_DICT.SPRING,
  SESSION_TERMS_DICT.SUMMER,
];

export const SESSION_TERMS_BY_MONTH = {
  fall: [9, 10, 11, 12],
  spring: [4, 5, 6],
  summer: [7, 8],
  winter: [1, 2, 3],
};

export const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const FISCAL_MONTH_LABELS = [
  'October',
  'November',
  'December',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
];

export const FISCAL_MONTH_PRIORITY = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];

export const SESSION_TYPES = {
  regular: 'Regular',
  small: 'Small',
  hybrid: 'Hybrid',
  hybridSmall: 'Hybrid-S',
  special: 'Special',
  motionHearing: 'Motion/Hearing',
} as const;
export type TrialSessionTypes =
  (typeof SESSION_TYPES)[keyof typeof SESSION_TYPES];

export const HYBRID_SESSION_TYPES = pick(SESSION_TYPES, [
  'hybrid',
  'hybridSmall',
]);

export const SESSION_STATUS_TYPES = {
  closed: 'Closed',
  new: 'New',
  open: 'Open',
};

export const SESSION_STATUS_GROUPS = {
  all: 'All',
  closed: SESSION_STATUS_TYPES.closed,
  new: SESSION_STATUS_TYPES.new,
  open: SESSION_STATUS_TYPES.open,
};

export const MAX_FILE_SIZE_MB = 250; // megabytes
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024; // bytes -> megabytes

export const ADC_SECTION = 'adc';
export const ADMISSIONS_SECTION = 'admissions';
export const CASE_SERVICES_SUPERVISOR_SECTION = 'caseServicesSupervisor';
export const CHAMBERS_SECTION = 'chambers';
export const CLERK_OF_COURT_SECTION = 'clerkofcourt';
export const DOCKET_SECTION = 'docket';
export const FLOATER_SECTION = 'floater';
export const PETITIONS_SECTION = 'petitions';
export const REPORTERS_OFFICE_SECTION = 'reportersOffice';
export const TRIAL_CLERKS_SECTION = 'trialClerks';

export const SECTIONS = sortBy([
  ADC_SECTION,
  ADMISSIONS_SECTION,
  CASE_SERVICES_SUPERVISOR_SECTION,
  CHAMBERS_SECTION,
  CLERK_OF_COURT_SECTION,
  DOCKET_SECTION,
  FLOATER_SECTION,
  PETITIONS_SECTION,
  REPORTERS_OFFICE_SECTION,
  TRIAL_CLERKS_SECTION,
]);

export const TRIAL_STATUS_TYPES: TrialStatusOption = {
  basisReached: {
    deprecated: false,
    displayOrder: 1,
    label: 'Basis Reached',
  },
  probableSettlement: {
    deprecated: false,
    displayOrder: 3,
    label: 'Probable Settlement',
  },
  probableTrial: {
    deprecated: false,
    displayOrder: 5,
    label: 'Probable Trial',
  },
  definiteTrial: {
    deprecated: false,
    displayOrder: 7,
    label: 'Definite Trial',
  },
  motionToDismiss: {
    deprecated: false,
    displayOrder: 9,
    label: 'Motion',
  },
  recall: {
    deprecated: false,
    displayOrder: 2,
    label: 'Recall',
  },
  continued: {
    deprecated: false,
    displayOrder: 4,
    label: 'Continued',
  },
  rule122: {
    deprecated: false,
    displayOrder: 6,
    label: 'Rule 122',
  },
  submittedCAV: {
    deprecated: false,
    displayOrder: 8,
    label: 'Submitted/CAV',
  },
};
export const DEPRECATED_TRIAL_STATUS_TYPES: TrialStatusOption = {
  setForTrial: {
    deprecated: true,
    displayOrder: 999,
    label: 'Set for Trial',
  },
  dismissed: {
    deprecated: true,
    displayOrder: 999,
    label: 'Dismissed',
  },
  settled: {
    deprecated: true,
    displayOrder: 999,
    label: 'Settled',
  },
};
export const ALL_TRIAL_STATUS_TYPES: TrialStatusOption = {
  ...TRIAL_STATUS_TYPES,
  ...DEPRECATED_TRIAL_STATUS_TYPES,
};
export type TrialStatusOption = {
  [key: string]: {
    deprecated: boolean;
    displayOrder: number;
    label: string;
  };
};

export const SCAN_MODES = {
  DUPLEX: 'duplex',
  FEEDER: 'feeder',
  FLATBED: 'flatbed',
};

export const SCAN_MODE_LABELS = {
  DUPLEX: 'Double sided',
  FEEDER: 'Single sided',
  FLATBED: 'Flatbed',
};

export const PRACTICE_TYPE = {
  IRS: 'IRS',
  DOJ: 'DOJ',
  Private: 'Private',
};

export const PRACTICE_TYPE_OPTIONS = [
  PRACTICE_TYPE.IRS,
  PRACTICE_TYPE.DOJ,
  PRACTICE_TYPE.Private,
];

export const PRACTITIONER_TYPE_OPTIONS = ['Attorney', 'Non-Attorney'];

export const ADMISSIONS_STATUS_OPTIONS = [
  'Active',
  'Suspended',
  'Disbarred',
  'Resigned',
  'Deceased',
  'Inactive',
];

export const DEFAULT_PROCEDURE_TYPE = PROCEDURE_TYPES[0];

export const ADVANCED_DOCUMENT_SEARCH_PAGE_SIZE = 100; // number of results displayed for each page when searching for documents
export const ADVANCED_CASE_SEARCH_PAGE_SIZE = 100; // number of results displayed for each page when searching for cases
export const CASE_LIST_PAGE_SIZE = 100; // number of results returned for each page for the external user dashboard case list
export const TODAYS_ORDERS_PAGE_SIZE = 100; // number of results returned for each page for the today's orders page
export const PRACTITIONER_SEARCH_PAGE_SIZE = 100; // number of results returned for each page for the practitioner search page
export const CASE_INVENTORY_PAGE_SIZE = 100; // number of results returned for each page in the case inventory report when rendered in the browser
export const CASE_INVENTORY_PRINT_REPORT_MAX_SIZE = 20000; // number of results to include in the printed version of the case inventory report
export const PENDING_REPORT_PAGE_SIZE = 100; // number of results displayed for each page in the pending report
export const COLD_CASE_REPORT_PAGE_SIZE = 100; // number of results displayed for each page in the cold case report
export const CASE_DEADLINES_REPORT_PAGE_SIZE = 100; // number of results displayed for each page in the case deadlines report
export const DOCKET_RECORD_PAGE_SIZE = 500; // number of results displayed for each page in the docket record
export const DOCKET_RECORD_PAGINATION_THRESHOLD = 1000; // paginate when docket entry count exceeds this threshold

// TODO: event codes need to be reorganized
export const ALL_EVENT_CODES = flatten([
  ...Object.values(EXTERNAL_FILING_EVENTS),
  ...Object.values(INTERNAL_FILING_EVENTS),
  ...Object.values(INITIAL_DOCUMENT_TYPES),
  ...Object.values(MINUTE_ENTRIES_MAP),
  ...Object.values(SYSTEM_GENERATED_DOCUMENT_TYPES),
])
  .map(item => item.eventCode)
  .concat(COURT_ISSUED_EVENT_CODES.map(item => item.eventCode))
  .sort();

export const ALL_DOCUMENT_TYPES_MAP = (() => {
  const allFilingEvents = flatten([
    ...Object.values(EXTERNAL_FILING_EVENTS),
    ...Object.values(INTERNAL_FILING_EVENTS),
  ]);
  const filingEventTypes = allFilingEvents;
  const orderDocTypes = ORDER_TYPES;
  const initialTypes = Object.values(INITIAL_DOCUMENT_TYPES);
  const signedTypes = Object.values(SIGNED_DOCUMENT_TYPES);
  const systemGeneratedTypes = Object.values(SYSTEM_GENERATED_DOCUMENT_TYPES);
  const minuteEntryTypes = Object.values(MINUTE_ENTRIES_MAP);

  const documentTypes = [
    ...initialTypes,
    ...PRACTITIONER_ASSOCIATION_DOCUMENT_TYPES_MAP,
    ...filingEventTypes,
    ...orderDocTypes,
    ...COURT_ISSUED_EVENT_CODES,
    ...signedTypes,
    ...systemGeneratedTypes,
    ...minuteEntryTypes,
  ];
  return documentTypes;
})();

export const ALL_DOCUMENT_TYPES = (() => {
  return ALL_DOCUMENT_TYPES_MAP.map(d => d.documentType)
    .filter(d => d)
    .sort();
})();

export const UNIQUE_OTHER_FILER_TYPE = 'Intervenor';
export const OTHER_FILER_TYPES = [
  UNIQUE_OTHER_FILER_TYPE,
  'Tax Matters Partner',
  'Partner Other Than Tax Matters Partner',
];

export const CASE_MESSAGE_DOCUMENT_ATTACHMENT_LIMIT = 5;

export const MESSAGE_QUEUE_TYPES = ['my', 'section'];

export const TRIAL_SESSION_ELIGIBLE_CASES_BUFFER = 50;

export const ADVANCED_SEARCH_TABS = {
  CASE: 'case',
  OPINION: 'opinion',
  ORDER: 'order',
  PRACTITIONER: 'practitioner',
};

export const DATE_RANGE_SEARCH_OPTIONS = {
  ALL_DATES: 'allDates',
  CUSTOM_DATES: 'customDates',
};

export const DOCKET_ENTRY_SEALED_TO_TYPES = {
  EXTERNAL: 'External', // Do not allow practitioners, petitioners, and irs practitioners to view the documents even when associated
  PUBLIC: 'Public', // associated privatePractitioners, irsPractitioner, petitioner can still view the docket entry if they are associated
};

export const ASCENDING: 'asc' = 'asc';
export const DESCENDING: 'desc' = 'desc';

export const SORT_ASCENDING_TEXT = {
  date: 'Oldest to newest',
  string: 'In A-Z ascending order',
  number: 'Lowest to highest',
};

export const SORT_DESCENDING_TEXT = {
  date: 'Newest to oldest',
  string: 'In Z-A descending order',
  number: 'Highest to lowest',
};

export const PRACTITIONER_DOCUMENT_TYPES_MAP = {
  APPLICATION_PACKAGE: 'Application Package',
  APPLICATION: 'Application',
  CERTIFICATE_OF_GOOD_STANDING: 'Certificate of Good Standing',
  FEE_RECEIPT: 'Fee Receipt',
  ADMISSIONS_CERTIFICATE: 'Admission Certificate',
  REFERENCE_INQUIRY: 'Reference Inquiry',
  RESPONSE_TO_REFERENCE_INQUIRY: 'Response to Reference Inquiry',
  DISCIPLINARY: 'Disciplinary',
  CHANGE_OF_NAME: 'Change of Name',
  CHANGE_OF_STATUS: 'Change of Status',
  EXAM_RELATED: 'Exam-Related',
  MISCELLANEOUS: 'Miscellaneous',
};

export const PRACTITIONER_DOCUMENT_TYPES = Object.values(
  PRACTITIONER_DOCUMENT_TYPES_MAP,
);

export const PENALTY_TYPES = {
  DETERMINATION_PENALTY_AMOUNT: 'determinationPenaltyAmount',
  IRS_PENALTY_AMOUNT: 'irsPenaltyAmount',
};

export const MAX_ELASTICSEARCH_PAGINATION = 10000;
export const MAX_SEARCH_CLIENT_RESULTS = 200;
export const MAX_CASE_SEARCH_RESULTS = 5000;
export const MAX_DOCUMENT_SEARCH_RESULTS = 5000;

export const JUDGE_TITLES = [
  'Judge',
  'Special Trial Judge',
  'Chief Special Trial Judge',
  'Chief Judge',
] as const;
export type JudgeTitle = (typeof JUDGE_TITLES)[number];

export const PETITION_TYPES = {
  autoGenerated: 'autoGenerated',
  userUploaded: 'userUploaded',
};

export type FileUploadProgressType = {
  file: any;
  uploadProgress: (progressEvent: any) => void;
};

export type FileUploadProgressValueType =
  FileUploadProgressType | FileUploadProgressType[];

export type CreatedCaseType = {
  contactPrimary: {
    address1: string;
    address2: string;
    address3: string;
    city: string;
    countryType: string;
    name: string;
    contactEmailAddress: string;
    phone: string;
    postalCode: string;
    state: string;
    email?: string;
  };
  caseType: string;
  caseCaption: string;
  attachmentToPetitionFileSize?: number;
  attachmentToPetitionFile: Blob;
  hasVerifiedIrsNotice: boolean;
  isPaper: boolean;
  mailingDate: string;
  orderDesignatingPlaceOfTrial?: boolean;
  orderForCds: boolean;
  statistics?: RawStatistic[];
  stinFile?: Blob;
  stinFileSize?: number;
  orderForFilingFee: boolean;
  partyType: string;
  petitionFile: Blob;
  petitionFileSize: number;
  petitionFileId?: string;
  petitionType?: string;
  petitionPaymentStatus: string;
  procedureType: string;
  receivedAt: string;
  applicationForWaiverOfFilingFeeFile?: Blob;
  corporateDisclosureFile?: Blob;
  requestForPlaceOfTrialFile?: Blob;
  status: string;
  contactSecondary?: {
    name: string;
  };
};

export const USER_MESSAGE_TYPES = {
  error: 'ERROR',
  success: 'SUCCESS',
  warning: 'WARNING',
};

export type UserMessageType =
  (typeof USER_MESSAGE_TYPES)[keyof typeof USER_MESSAGE_TYPES];

export const BROADCAST_MESSAGES = {
  appHasUpdated: 'appHasUpdated',
  userLogout: 'userLogout',
};

export const STATUS_REPORT_ORDER_OPTIONS = {
  issueOrderOptions: {
    justThisCase: 'justThisCase',
    allCasesInGroup: 'allCasesInGroup',
  },
  orderTypeOptions: {
    statusReport: 'statusReport',
    stipulatedDecision: 'statusReportStipulatedDecision',
  },
  jurisdictionOptions: {
    retained: 'retained',
    restored: 'restoredToGeneralDocket',
  },
};

export const MAX_STATUS_REPORT_ORDER_TEXT_CHARACTERS = 256;

export const TROUBLESHOOTING_INFO = {
  APP_SUPPORT_EMAIL: 'dawson.support@ustaxcourt.gov',
  FILE_UPLOAD_TROUBLESHOOTING_LINK:
    'https://ustaxcourt.gov/dawson_faqs_case_management.html#FAQS6',
};

export const MINUTE_SHEET_FORM_SECTION_MAP = {
  actionsAndFilingsSection: 'actionsAndFilingsSection',
  caseMetadataSection: 'caseMetadataSection',
  exhibitsSection: 'exhibitsSection',
  jurisdictionSection: 'jurisdictionSection',
  motionsSection: 'motionsSection',
  ordersSection: 'ordersSection',
  petitionersSection: 'petitionersSection',
  respondentsSection: 'respondentsSection',
  trialBriefSection: 'trialBriefSection',
  trialSessionMetadataSection: 'trialSessionMetadataSection',
  witnessesSection: 'witnessesSection',
} as const;

export const TRIAL_OPTIONS = {
  trial: 'Trial',
  partialTrial: 'Partial Trial',
  furtherTrial: 'Further Trial',
} as const;
export type TrialOption = keyof typeof TRIAL_OPTIONS;

export const HEARING_OPTIONS = {
  hearing: 'Hearing',
  motionHearing: 'Motion Hearing',
  furtherHearing: 'Further Hearing',
} as const;
export type HearingOption = keyof typeof HEARING_OPTIONS;

export const TRIAL_HEARING_OPTIONS = {
  ...TRIAL_OPTIONS,
  ...HEARING_OPTIONS,
} as const;
export type TrialHearingOption = keyof typeof TRIAL_HEARING_OPTIONS;

export const STATUS_REPORT_ORDERED_FOR_OPTIONS = {
  petitioner: 'Petitioner',
  respondent: 'Respondent',
  joint: 'Joint',
  other: 'Other',
} as const;
export type StatusReportOrderedForOption =
  keyof typeof STATUS_REPORT_ORDERED_FOR_OPTIONS | '';

export const MOTION_FILED_BY_OPTIONS = {
  intervenor: 'Intervenor',
  joint: 'Joint',
  petitioner: 'Petitioner',
  respondent: 'Respondent',
  thirdParty: 'Third Party',
} as const;
export type MotionFiledByOption = keyof typeof MOTION_FILED_BY_OPTIONS;

export const MOTION_STATUS_OPTIONS = {
  seeOrder: 'See Order',
  cav: 'CAV',
  denied: 'Denied',
  granted: 'Granted',
  filed: 'Filed',
  lodged: 'Lodged',
} as const;
export type MotionStatusOption = keyof typeof MOTION_STATUS_OPTIONS;

export const MOTION_TYPE_OPTIONS = {
  motionToDismissLackOfProsecution: 'Motion to Dismiss - Lack of Prosecution',
  motionToDismissLackOfJurisdiction: 'Motion to Dismiss - Lack of Jurisdiction',
  motionToDismissFailureToProperlyProsecute:
    'Motion to Dismiss - Failure to Properly Prosecute',
  motionToDismiss: 'Motion to Dismiss',
  motionForContinuance: 'Motion for Continuance',
  motionForGeneralContinuance: 'Motion for General Continuance',
} as const;
export type MotionTypeOption = keyof typeof MOTION_TYPE_OPTIONS;

export const MOTION_OBJECTION_OPTIONS = {
  noObjection: 'No Objection',
  objection: 'Objection',
  unknown: 'Unknown',
} as const;
export type MotionObjectionOption = keyof typeof MOTION_OBJECTION_OPTIONS;
export const MOTION_OBJECTION_OPTIONS_INVERTED = invert(
  MOTION_OBJECTION_OPTIONS,
);

export const ACTION_DOCUMENT_TYPE_OPTIONS = {
  entryOfAppearance: 'Entry of Appearance',
  limitedEntryOfAppearance: 'Limited Entry of Appearance',
  proposedStipulatedDecision: 'Proposed Stipulated Decision',
  orderToShowCause: 'Order to Show Cause',
  filing: 'Filing',
  motion: 'Motion',
  notice: 'Notice',
  order: 'Order',
  other: 'Other',
} as const;
export type ActionDocumentTypeOption =
  keyof typeof ACTION_DOCUMENT_TYPE_OPTIONS;
export const ACTION_DOCUMENT_TYPE_OPTIONS_INVERTED = invert(
  ACTION_DOCUMENT_TYPE_OPTIONS,
);

export const ACTION_FILED_BY_OPTIONS = {
  petitioner: 'Petitioner',
  respondent: 'Respondent',
  practitioner: 'Practitioner',
  joint: 'Joint',
  other: 'Other',
  court: 'Court',
} as const;
export type ActionFiledByOption = keyof typeof ACTION_FILED_BY_OPTIONS;
export const ACTION_FILED_BY_OPTIONS_INVERTED = invert(ACTION_FILED_BY_OPTIONS);

export const ACTION_STATUS_OPTIONS = {
  seeOrder: 'See Order',
  cav: 'CAV',
  denied: 'Denied',
  deniedAsMoot: 'Denied as Moot',
  granted: 'Granted',
  filed: 'Filed',
  lodged: 'Lodged',
} as const;
export type ActionStatusOption = keyof typeof ACTION_STATUS_OPTIONS;

export const BRIEF_TYPE_OPTIONS = {
  seriatimBrief: 'Seriatim Brief',
  simultaneous: 'Simultaneous Brief',
  simultaneousMemoranda: 'Simultaneous Memoranda of Law',
  simultaneousSupplemental: 'Simultaneous Supplemental Brief',
} as const;
export type BriefTypeOption = keyof typeof BRIEF_TYPE_OPTIONS;

export const EXHIBIT_STATUS_OPTIONS = {
  admitted: 'Admitted',
  notAdmitted: 'Not admitted',
  withdrawn: 'Withdrawn',
  notOffered: 'Not offered',
  reserved: 'Reserved',
  identificationOnly: 'Identification only',
  demonstrative: 'Demonstrative',
  otherSeeNote: 'Other - see note',
} as const;
export type ExhibitStatusOption = keyof typeof EXHIBIT_STATUS_OPTIONS;

export const PARTY_TYPE_OPTIONS_MAP = {
  petitioner: 'Petitioner',
  respondent: 'Respondent',
} as const;
export type PartyTypeOption = keyof typeof PARTY_TYPE_OPTIONS_MAP;

export const BRIEF_SUBTYPE = {
  answering: 'Answering',
  memoranda: 'Memoranda',
  opening: 'Opening',
  reply: 'Reply',
  simultaneousSupplemental: '',
  surReply: 'Sur-reply',
} as const;

export const PETITIONER_ROLE_OPTIONS = {
  counsel: 'Counsel',
  proSe: 'Pro Se',
  proSeSe: 'Pro Se Se',
  intervenor: 'Intervenor',
  participant: 'Participant',
  translator: 'Translator',
  studentIntern: 'Student Intern',
  thirdParty: 'Third Party',
  other: 'Other',
} as const;
export type PetitionerRoleOption = keyof typeof PETITIONER_ROLE_OPTIONS;
export const PETITIONER_ROLE_OPTIONS_INVERTED = invert(PETITIONER_ROLE_OPTIONS);

export const RESPONDENT_ROLE_OPTIONS = {
  counsel: 'Counsel',
  thirdParty: 'Third Party',
  other: 'Other',
} as const;
export type RespondentRoleOption = keyof typeof RESPONDENT_ROLE_OPTIONS;
export const RESPONDENT_ROLE_OPTIONS_INVERTED = invert(RESPONDENT_ROLE_OPTIONS);
export const MAX_NUMBER_DEFICIENCY_STATISTICS = 12;
export const MAX_NUMBER_DEFICIENCY_STATISTIC_PENALTIES = 10;

export const MOTION_ORDER_RESPONSE_OPTIONS = {
  issueOrderOptions: {
    ALL_CASES: 'All cases in this group',
    THIS_CASE_ONLY: 'Just this case',
  },
  orderType: 'motionOrderResponse',
};

export const MAX_ORDER_RESPONSE_TEXT_CHARACTERS = 256;

export const GRANT_DENY_MOTION_OPTIONS = {
  issueOrderOptions: {
    allCasesInGroup: 'allCasesInGroup',
    justThisCase: 'justThisCase',
  },
  dueDateMessageOptions: {
    statusReport: 'statusReport',
    statusReportOrStipulatedDecision: 'statusReportOrStipulatedDecision',
  },
  jurisdictionOptions: {
    retained: 'retained',
    restored: 'restoredToGeneralDocket',
  },
  filingPartyOptions: {
    petitioners: 'Petitioner(s)',
    respondent: 'Respondent',
    joint: 'Joint',
    parties: 'Parties',
  },
  orderType: 'grantDenyMotion',
  pdfParagraphClass: 'grant-deny-indent-paragraph',
  pdfOrderModifierClass: 'grant-deny-motion-order',
  pdfParagraphIndentPx: 56,
};

export const MAX_GRANT_DENY_MOTION_ADDITIONAL_TEXT_CHARACTERS = 256;

export const TERM_GENERATOR_DEFAULT_VALUES = {
  MAX_SESSIONS_PER_WEEK: 6,
  MAX_SESSIONS_PER_LOCATION: 5,
  REGULAR_CASE_MINIMUM_QUANTITY: 40,
  REGULAR_CASE_MAX_QUANTITY: 100,
  SMALL_CASE_MINIMUM_QUANTITY: 40,
  SMALL_CASE_MAX_QUANTITY: 125,
  HYBRID_CASE_MINIMUM_QUANTITY: 50,
  HYBRID_CASE_MAX_QUANTITY: 100,
} as const;

export const MOBILE_SCREEN_BREAKPOINT = 640;

export const ALLOWED_EVENT_CODES = [
  'P',
  'ATP',
  'DISC',
  'NOT',
  'NOTR',
  'NTD',
  ...STANDING_ORDER_EVENT_CODES,
  'TCRP',
  'NORP',
  'NOIP',
  'NCTL',
  'NODC',
];

export const PRO_SE_CHECKLIST = 'pro-se-checklist';

export const NOT_PROVIDED = 'Not Provided';

export const AWS_BATCH_POLLING_INTERVAL = 5000;

export const AWS_BATCH_POLLING_TIMEOUT = 600000;

export const EXPLICITLY_DENIED_CONSOLIDATED_GROUP_FILING_EVENT_CODES = ['NOTW'];

export const EVENT_CODES_WITH_NO_ORDER = [
  'COED',
  'MEMO',
  'MOP',
  'MOTR',
  'NCON',
  'NOA',
  'NOB',
  'NOC',
  'NOCE',
  'NOEI',
  'NOEP',
  'NOI',
  'NOST',
  'NOT',
  'NOTT',
  'NOTW',
  'NOU',
  'OBJ',
  'OBJE',
  'OBJN',
  'OCS',
  'OP',
  'OPPO',
  'RCOM',
  'ROA',
  'SEOB',
  'SIOB',
  'SIOM',
  'SOMB',
  'SOP',
  'SORI',
  'TCOP',
];

export const PRACTITIONER_ONLY_EVENT_CODES = ['M112', 'NOTW'];

export const PETITION_DUPLICATE_ERROR = 'PETITION_DUPLICATE_ERROR';

export const PAYMENT_PORTAL_FEE_TYPES = {
  PETITION_FILING_FEE: 'PETITION_FILING_FEE',
} as Record<string, 'PETITION_FILING_FEE'>;

export const GRAPH_COLORS = {
  BLUE: '#005EA2',
  DARK_BLUE: '#162E51',
  YELLOW: '#FFBE2E',
  RED: '#D83933',
  DARK_RED: '#B50909',
  GREEN: '#2E8540',
};

type PaymentMethod = NonNullable<
  ProcessPaymentResponse['transactions'][number]['paymentMethod']
>;

export const DEFAULT_PAYMENT_DECLINED_MESSAGES: Record<PaymentMethod, string> =
  {
    ACH: 'ACH payment failed',
    'Credit/Debit Card': 'Credit card payment failed',
    PayPal: 'PayPal payment failed',
  };

export const DEFAULT_PAYMENT_FAILED_MESSAGE =
  'Something went wrong when paying the filing fee';
