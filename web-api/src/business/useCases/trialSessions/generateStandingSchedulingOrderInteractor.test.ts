jest.mock('@web-api/persistence/postgres/users/getUsersInSections');
import { DbUser } from '@web-api/persistence/postgres/users/mapper';
import type { standingSchedulingOrder } from '@web-api/business/utilities/documentGenerators/standingSchedulingOrder';
import { RawTrialSession } from '@shared/business/entities/trialSessions/TrialSession';
import { TRIAL_SESSION_PROCEEDING_TYPES } from '@shared/business/entities/EntityConstants';
import { applicationContext } from '@shared/business/test/createTestApplicationContext';
import { generateStandingSchedulingOrderInteractor } from './generateStandingSchedulingOrderInteractor';
import { getUsersInSections as getUsersInSectionsMock } from '@web-api/persistence/postgres/users/getUsersInSections';

describe('generateStandingSchedulingOrderInteractor', () => {
  const CASE_DETAIL = {
    caseCaption: 'Ryan Strehorn, Petitioner',
    docketNumber: '1700-25',
    docketNumberWithSuffix: '1700-25L',
  } as RawCase;
  const REPORTING_TRIAL_SESSION = {
    chambersPhoneNumber: '2025210810',
    judge: { name: 'Buch' },
    proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
    startDate: '2026-05-18T04:00:00.000Z',
    trialLocation: 'San Diego, California',
  } as RawTrialSession;

  const getUsersInSections = jest.mocked(getUsersInSectionsMock);

  const getGeneratorData = (): Parameters<
    typeof standingSchedulingOrder
  >[0]['data'] =>
    applicationContext.getDocumentGenerators().standingSchedulingOrder.mock
      .calls[0][0].data;

  beforeEach(() => {
    getUsersInSections.mockResolvedValue([
      {
        judgeFullName: 'Ronald L. Buch',
        judgeTitle: 'Judge',
        name: 'Buch',
      } as DbUser,
    ]);
  });

  it('should call the Standing Scheduling Order document generator with the case caption and formatted due date information', async () => {
    await generateStandingSchedulingOrderInteractor(applicationContext, {
      caseDetail: CASE_DETAIL,
      trialSession: REPORTING_TRIAL_SESSION,
    });

    expect(getGeneratorData()).toEqual({
      caseCaptionExtension: 'Petitioner',
      caseTitle: 'Ryan Strehorn',
      docketNumberWithSuffix: '1700-25L',
      trialInfo: {
        chambersPhoneNumber: '(202) 521-0810',
        formattedDueDate: 'May 18, 2026',
        formattedJudgeName: 'Judge Buch',
        formattedServedDate: expect.stringMatching(/^\d{2}\/\d{2}\/\d{2}$/),
        trialLocation: 'San Diego, California',
      },
    });
  });

  it('should send empty strings for the chambers phone number and trial location when the trial session does not have them', async () => {
    const trialSession = {
      ...REPORTING_TRIAL_SESSION,
      chambersPhoneNumber: undefined,
      trialLocation: undefined,
    } as RawTrialSession;

    await generateStandingSchedulingOrderInteractor(applicationContext, {
      caseDetail: CASE_DETAIL,
      trialSession,
    });

    expect(getGeneratorData().trialInfo).toMatchObject({
      chambersPhoneNumber: '',
      trialLocation: '',
    });
  });

  it('should reject when the judge assigned to the trial session cannot be found', async () => {
    getUsersInSections.mockResolvedValue([]);

    await expect(
      generateStandingSchedulingOrderInteractor(applicationContext, {
        caseDetail: CASE_DETAIL,
        trialSession: REPORTING_TRIAL_SESSION,
      }),
    ).rejects.toThrow('Judge Buch was not found');
  });

  it('should add a served stamp to the generated document and return the stamped pdf', async () => {
    const generatedPdf = new Uint8Array([1, 2, 3]);
    const stampedPdf = new Uint8Array([4, 5, 6]);
    applicationContext
      .getDocumentGenerators()
      .standingSchedulingOrder.mockResolvedValue(generatedPdf);
    applicationContext
      .getUseCaseHelpers()
      .addServedStampToDocument.mockResolvedValue(stampedPdf);

    const result = await generateStandingSchedulingOrderInteractor(
      applicationContext,
      {
        caseDetail: CASE_DETAIL,
        trialSession: REPORTING_TRIAL_SESSION,
      },
    );

    expect(
      applicationContext.getUseCaseHelpers().addServedStampToDocument,
    ).toHaveBeenCalledWith({
      applicationContext,
      pdfData: generatedPdf,
    });
    expect(result).toBe(stampedPdf);
  });
});
