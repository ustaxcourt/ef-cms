import { FORMATS } from '@shared/business/utilities/DateHandler';
import {
  CASE_STATUS_TYPES,
  SESSION_TYPES,
  STATUS_REPORT_ORDER_OPTIONS,
} from '@shared/business/entities/EntityConstants';
import { state } from '@web-client/presenter/app.cerebral';
import { isLeadCase } from '@shared/business/entities/cases/Case';
import { formatAdditionalOrderClauseForRichText } from '@web-client/utilities/formatAdditionalOrderClauseForRichText';
import { getConsolidatedCasesWording } from '@web-client/utilities/getConsolidatedCasesWording';
import {
  additionalOrderTextArrayWithRequiredFirstField,
  normalizeAdditionalOrderTextArray,
} from '@web-client/utilities/normalizeAdditionalOrderTextArray';

export const prepareStatusReportOrderAction = ({
  applicationContext,
  get,
  store,
}: ActionProps): void => {
  const {
    additionalOrderTextArray,
    dueDate,
    issueOrder,
    jurisdiction,
    orderType,
    strickenFromTrialSessions,
  } = get(state.form);
  const caseDetail = get(state.caseDetail);
  const trialSession = get(state.trialSession);

  const { statusReportFilingDate, statusReportIndex } = get(
    state.statusReportOrder,
  );

  const isCalendared = caseDetail.status === CASE_STATUS_TYPES.calendared;
  const isMotionOrHearing =
    trialSession.sessionType === SESSION_TYPES.motionHearing;
  const isLeadCaseResult = isLeadCase(caseDetail);
  const hasOrderType = !!orderType;
  const hasStrickenFromTrialSessions = !!strickenFromTrialSessions;
  const hasJurisdiction = !!jurisdiction;
  const rawAdditionalOrderTextArray = additionalOrderTextArray ?? [];
  const meaningfulAdditionalOrderTextArray = normalizeAdditionalOrderTextArray(
    rawAdditionalOrderTextArray,
  );
  store.set(
    state.form.additionalOrderTextArray,
    additionalOrderTextArrayWithRequiredFirstField(
      meaningfulAdditionalOrderTextArray,
    ),
  );
  const hasAdditionalOrderTextArray =
    meaningfulAdditionalOrderTextArray.length > 0;

  const dueDateFormatted = applicationContext
    .getUtilities()
    .formatDateString(dueDate, FORMATS.MONTH_DAY_YEAR);

  const statusReportFilingDateFormatted = applicationContext
    .getUtilities()
    .formatDateString(statusReportFilingDate, FORMATS.MONTH_DAY_YEAR);

  const isOnLeadCaseAndAllCases =
    isLeadCaseResult &&
    issueOrder ===
      STATUS_REPORT_ORDER_OPTIONS.issueOrderOptions.allCasesInGroup;

  const consolidatedCasesWording = getConsolidatedCasesWording(
    isOnLeadCaseAndAllCases,
  );

  let calendaredLine = '';
  if (isCalendared && !isMotionOrHearing) {
    const formattedTrialDate = applicationContext
      .getUtilities()
      .formatDateString(caseDetail.trialDate, FORMATS.MONTH_DAY_YEAR);
    calendaredLine = `${consolidatedCasesWording.calendaredPreamble} set for trial at the session of the Court commencing on ${formattedTrialDate}, in ${caseDetail.trialLocation}. `;
  }

  const filedLine = isOnLeadCaseAndAllCases
    ? `<p class="indent-paragraph">${calendaredLine}On ${statusReportFilingDateFormatted}, a status report was filed (lead case doc. no. ${statusReportIndex}). For cause, it is</p>`
    : `<p class="indent-paragraph">${calendaredLine}On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. ${statusReportIndex}). For cause, it is</p>`;

  const orderTypeLine =
    hasOrderType &&
    orderType === STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport
      ? `<p class="indent-paragraph">ORDERED that the parties shall file a further status report by ${dueDateFormatted}.</p>`
      : hasOrderType
        ? `<p class="indent-paragraph">ORDERED that the parties shall file a status report or proposed stipulated decision by ${dueDateFormatted}.</p>`
        : '';

  const strickenLine = hasStrickenFromTrialSessions
    ? `<p class="indent-paragraph">ORDERED that ${consolidatedCasesWording.orderedSubject} stricken from the trial session.</p>`
    : '';

  const jurisdictionLine =
    hasJurisdiction &&
    jurisdiction === STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.retained
      ? '<p class="indent-paragraph">ORDERED that jurisdiction is retained by the undersigned.</p>'
      : hasJurisdiction
        ? `<p class="indent-paragraph">ORDERED that ${consolidatedCasesWording.orderedSubject} restored to the general docket.</p>`
        : '';

  let additionalTextLine = '';
  if (hasAdditionalOrderTextArray) {
    meaningfulAdditionalOrderTextArray.forEach((text, index) => {
      const clause = formatAdditionalOrderClauseForRichText(text);
      additionalTextLine += `<p class="indent-paragraph">ORDERED that ${clause}${
        index < meaningfulAdditionalOrderTextArray.length - 1
          ? ' It is further'
          : ''
      }</p>`;
    });
  }

  const linesWithText = [
    orderTypeLine,
    strickenLine,
    jurisdictionLine,
    additionalTextLine,
  ].filter(line => line);

  const richText =
    filedLine +
    linesWithText
      .map((line, index) => {
        const isLastLine = index === linesWithText.length - 1;
        return isLastLine ? line : line.replace('</p>', ' It is further</p>');
      })
      .join('');

  store.set(state.form.documentTitle, get(state.form.docketEntryDescription));
  store.set(state.form.eventCode, 'O');
  store.set(state.form.richText, richText);
  store.set(state.form.statusReportFilingDate, statusReportFilingDate);
  store.set(state.form.statusReportIndex, statusReportIndex);
  store.set(state.form.parentMessageId, get(state.parentMessageId));

  const documentToEdit = get(state.documentToEdit);
  if (documentToEdit?.docketEntryId) {
    store.set(state.form.docketEntryIdToEdit, documentToEdit.docketEntryId);
  }
};
