import {
  FORMATS,
  formatDateString,
  formatNow,
} from '@shared/business/utilities/DateHandler';
import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { ServerApplicationContext } from '@web-api/applicationContext';
import { formatTrialNoticePhoneNumber } from '@shared/business/utilities/formatPhoneNumber';
import { getCaseCaptionMeta } from '@shared/business/utilities/getCaseCaptionMeta';
import { getJudgeWithTitle } from '@web-api/business/utilities/getJudgeWithTitle';

export const generateStandingSchedulingOrderInteractor = async (
  applicationContext: ServerApplicationContext,
  {
    caseDetail,
    trialSession,
  }: { caseDetail: RawCase; trialSession: RawTrialSession },
): Promise<Uint8Array> => {
  const { caseCaptionExtension, caseTitle } = getCaseCaptionMeta(caseDetail);

  const formattedJudgeName = await getJudgeWithTitle({
    judgeUserName: trialSession.judge?.name,
  });

  const pdfData = await applicationContext
    .getDocumentGenerators()
    .standingSchedulingOrder({
      applicationContext,
      data: {
        caseCaptionExtension,
        caseTitle,
        docketNumberWithSuffix: caseDetail.docketNumberWithSuffix,
        trialInfo: {
          chambersPhoneNumber:
            formatTrialNoticePhoneNumber(trialSession.chambersPhoneNumber) ||
            '',
          formattedDueDate: formatDateString(
            trialSession.startDate,
            FORMATS.MONTH_DAY_YEAR,
          ),
          formattedDueDateWithDayOfWeek: formatDateString(
            trialSession.startDate,
            FORMATS.MONTH_DAY_YEAR_WITH_DAY_OF_WEEK,
          ),
          formattedJudgeName,
          formattedServedDate: formatNow(FORMATS.MMDDYY),
          trialLocation: trialSession.trialLocation || '',
        },
      },
    });

  return await applicationContext.getUseCaseHelpers().addServedStampToDocument({
    applicationContext,
    pdfData,
  });
};
