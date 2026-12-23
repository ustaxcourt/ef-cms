import {
  COURT_ISSUED_EVENT_CODES,
  EVENT_CODES_THAT_ALLOW_FREE_TEXT,
  GRANT_DENY_MOTION_OPTIONS,
  MOTION_ORDER_RESPONSE_OPTIONS,
} from '@shared/business/entities/EntityConstants';
import {
  FORMATS,
  formatDateString,
} from '@shared/business/utilities/DateHandler';

type OrderMetadata = {
  documentTitle: string;
  documentType?: string;
  draftOrderState?: { freeText?: string };
  dueDate: string;
  eventCode: string;
  freeText?: string;
  initialFreeText: string;
  jurisdiction: string;
  orderType: string;
  strickenFromTrialSessions: boolean;
};

export const setOrderEventCodeAndFreeText = (
  documentMetadata: OrderMetadata,
): void => {
  if (
    documentMetadata.strickenFromTrialSessions &&
    documentMetadata.jurisdiction === 'retained'
  ) {
    const ojrEventCode = COURT_ISSUED_EVENT_CODES.find(
      e => e.eventCode === 'OJR',
    );
    documentMetadata.documentType = ojrEventCode?.documentType;
    documentMetadata.eventCode = 'OJR';
  }

  if (EVENT_CODES_THAT_ALLOW_FREE_TEXT.includes(documentMetadata.eventCode)) {
    const freeText = generateFreeText(documentMetadata);
    documentMetadata.freeText = freeText;
    if (documentMetadata.draftOrderState) {
      documentMetadata.draftOrderState.freeText = freeText;
    }
  }
};

function generateFreeText(documentMetadata: OrderMetadata): string {
  const {
    documentTitle,
    dueDate,
    eventCode,
    jurisdiction,
    orderType,
    strickenFromTrialSessions,
    initialFreeText,
  } = documentMetadata;

  const formattedDueDate = formatDateString(dueDate, FORMATS.MMDDYYYY);

  if (eventCode === 'OJR') {
    return [
      orderType === 'statusReport' &&
        `. Parties by ${formattedDueDate} shall file a status report.`,
      orderType === 'statusReportStipulatedDecision' &&
        `. Parties by ${formattedDueDate} shall file a status report or proposed stipulated decision.`,
      orderType !== 'statusReportStipulatedDecision' &&
        orderType !== 'statusReport' &&
        strickenFromTrialSessions &&
        '.',
      strickenFromTrialSessions &&
        'Case is stricken from the current trial session.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  if (eventCode === 'O') {
    if (orderType === MOTION_ORDER_RESPONSE_OPTIONS.orderType) {
      return initialFreeText;
    } else if (orderType === GRANT_DENY_MOTION_OPTIONS.orderType) {
      return documentTitle;
    } else if (orderType || jurisdiction) {
      return [
        'Order',
        orderType === 'statusReport' &&
          `parties by ${formattedDueDate} shall file a status report.`,
        orderType === 'statusReportStipulatedDecision' &&
          `parties by ${formattedDueDate} shall file a status report or proposed stipulated decision.`,
        strickenFromTrialSessions &&
          'Case is stricken from the current trial session.',
        jurisdiction === 'restoredToGeneralDocket' &&
          'Case is no longer jurisdiction retained and is restored to the general docket.',
      ]
        .filter(Boolean)
        .join(' ');
    }
  }
  return documentTitle;
}
