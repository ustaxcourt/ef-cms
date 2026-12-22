import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { ServerApplicationContext } from '@web-api/applicationContext';
import { formatTrialNoticePhoneNumber } from '@shared/business/utilities/formatPhoneNumber';
import { getCaseCaptionMeta } from '@shared/business/utilities/getCaseCaptionMeta';
import { getClerkOfTheCourtInfo } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValue';
import { getJudgeWithTitle } from '@web-api/business/utilities/getJudgeWithTitle';

export const generateNoticeOfAssignmentOfJudgeInteractor = async (
  applicationContext: ServerApplicationContext,
  {
    caseDetail,
    trialSession,
  }: { caseDetail: RawCase; trialSession: RawTrialSession },
): Promise<Uint8Array> => {
  const { caseCaptionExtension, caseTitle } = getCaseCaptionMeta(caseDetail);

  const judgeTitleWithFullName = await getJudgeWithTitle({
    judgeUserName: trialSession.judge?.name,
    useFullName: true,
  });

  const { name, title } = await getClerkOfTheCourtInfo();

  return await applicationContext
    .getDocumentGenerators()
    .noticeOfAssignmentOfJudge({
      applicationContext,
      data: {
        caseCaptionExtension,
        caseTitle,
        chambersPhoneNumber: formatTrialNoticePhoneNumber(
          trialSession.chambersPhoneNumber,
        ),
        docketNumberWithSuffix: caseDetail.docketNumberWithSuffix,
        judgeTitleWithFullName,
        nameOfClerk: name,
        titleOfClerk: title,
      },
    });
};
