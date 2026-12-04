jest.mock('@web-api/persistence/postgres/users/getUsersInSections');
import { DbUser } from '@web-api/persistence/postgres/users/mapper';
import { NoticeOfAssignmentOfJudgeParams } from '@shared/business/utilities/pdfGenerator/documentTemplates/NoticeOfAssignmentOfJudge';
import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { TRIAL_SESSION_PROCEEDING_TYPES } from '@shared/business/entities/EntityConstants';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { generateNoticeOfAssignmentOfJudgeInteractor } from './generateNoticeOfAssignmentOfJudgeInteractor';
import { getFeatureFlagValues as getFeatureFlagValuesMock } from '@web-api/persistence/postgres/featureFlag/getFeatureFlagValues';
import { getUsersInSections as getUsersInSectionsMock } from '@web-api/persistence/postgres/users/getUsersInSections';

describe('generateNoticeOfAssignmentOfJudgeInteractor', () => {
  const CASE_DETAIL = {
    caseCaption: 'Raquelito C. Placido, Petitioner',
    docketNumber: '8715-23',
    docketNumberWithSuffix: '8715-23',
  } as RawCase;
  const REPORTING_TRIAL_SESSION = {
    chambersPhoneNumber: '2025210810',
    judge: { name: 'Buch' },
    proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
    startDate: '2026-05-18T04:00:00.000Z',
    trialLocation: 'San Diego, California',
  } as RawTrialSession;

  const getFeatureFlagValues = jest.mocked(getFeatureFlagValuesMock);
  const getUsersInSections = jest.mocked(getUsersInSectionsMock);

  const getGeneratorData = (): NoticeOfAssignmentOfJudgeParams =>
    applicationContext.getDocumentGenerators().noticeOfAssignmentOfJudge.mock
      .calls[0][0].data;

  beforeEach(() => {
    getFeatureFlagValues.mockResolvedValue([
      {
        name: 'clerk-of-court-configuration',
        value: {
          current: {
            name: 'Charles G. Jeane',
            title: 'Clerk of the Court',
          },
        },
      },
    ]);

    getUsersInSections.mockResolvedValue([
      {
        judgeFullName: 'Ronald L. Buch',
        judgeTitle: 'Judge',
        name: 'Buch',
      } as DbUser,
    ]);
  });

  it('should call the Notice of Assignment of Judge document generator with the judge full name, chambers phone number, and clerk of the court', async () => {
    await generateNoticeOfAssignmentOfJudgeInteractor(applicationContext, {
      caseDetail: CASE_DETAIL,
      trialSession: REPORTING_TRIAL_SESSION,
    });

    expect(getGeneratorData()).toEqual({
      caseCaptionExtension: 'Petitioner',
      caseTitle: 'Raquelito C. Placido',
      chambersPhoneNumber: '(202) 521-0810',
      docketNumberWithSuffix: '8715-23',
      judgeTitleWithFullName: 'Judge Ronald L. Buch',
      nameOfClerk: 'Charles G. Jeane',
      titleOfClerk: 'Clerk of the Court',
    });
  });

  it('should not send a chambers phone number when the trial session does not have one', async () => {
    const trialSession = {
      ...REPORTING_TRIAL_SESSION,
      chambersPhoneNumber: undefined,
    } as RawTrialSession;

    await generateNoticeOfAssignmentOfJudgeInteractor(applicationContext, {
      caseDetail: CASE_DETAIL,
      trialSession,
    });

    expect(getGeneratorData().chambersPhoneNumber).toBeUndefined();
  });

  it('should reject when the judge assigned to the trial session cannot be found', async () => {
    getUsersInSections.mockResolvedValue([]);

    await expect(
      generateNoticeOfAssignmentOfJudgeInteractor(applicationContext, {
        caseDetail: CASE_DETAIL,
        trialSession: REPORTING_TRIAL_SESSION,
      }),
    ).rejects.toThrow('Judge Buch was not found');
  });

  it('should return the pdf created by the document generator', async () => {
    const generatedPdf = new Uint8Array([1, 2, 3]);
    applicationContext
      .getDocumentGenerators()
      .noticeOfAssignmentOfJudge.mockResolvedValue(generatedPdf);

    const result = await generateNoticeOfAssignmentOfJudgeInteractor(
      applicationContext,
      {
        caseDetail: CASE_DETAIL,
        trialSession: REPORTING_TRIAL_SESSION,
      },
    );

    expect(result).toBe(generatedPdf);
  });
});
