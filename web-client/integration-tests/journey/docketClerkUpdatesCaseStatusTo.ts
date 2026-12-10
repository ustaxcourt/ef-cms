import { runCompute } from '@web-client/presenter/test.cerebral';
import { updateCaseModalHelper as updateCaseModalHelperComputed } from '../../src/presenter/computeds/updateCaseModalHelper';
import { withAppContextDecorator } from '../../src/withAppContext';

export const docketClerkUpdatesCaseStatusToOperation = async (
  cerebralTest,
  caseStatusToUpdateTo: string,
  associatedJudge = 'Chief Judge',
  associatedJudgeId?: string,
): Promise<void> => {
  await cerebralTest.runSequence('gotoCaseDetailSequence', {
    docketNumber: cerebralTest.docketNumber,
  });

  const currentStatus = cerebralTest.getState('caseDetail.status');

  await cerebralTest.runSequence('openUpdateCaseModalSequence');

  const updateCaseModalHelper: any = runCompute(
    withAppContextDecorator(updateCaseModalHelperComputed) as any,
    {
      state: cerebralTest.getState(),
    },
  );

  expect(updateCaseModalHelper.caseStatusOptions).toContain(
    caseStatusToUpdateTo,
  );
  expect(cerebralTest.getState('modal.showModal')).toEqual(
    'UpdateCaseModalDialog',
  );
  expect(cerebralTest.getState('modal.caseStatus')).toEqual(currentStatus);

  await cerebralTest.runSequence('updateModalValueSequence', {
    key: 'caseStatus',
    value: caseStatusToUpdateTo,
  });

  await cerebralTest.runSequence('updateModalValueSequence', {
    key: 'associatedJudge',
    value: associatedJudge,
  });

  await cerebralTest.runSequence('updateModalValueSequence', {
    key: 'associatedJudgeId',
    value: associatedJudgeId,
  });

  await cerebralTest.runSequence('submitUpdateCaseModalSequence');

  expect(cerebralTest.getState('caseDetail.status')).toEqual(
    caseStatusToUpdateTo,
  );
  expect(cerebralTest.getState('modal')).toEqual({});
};

export const docketClerkUpdatesCaseStatusTo = (
  cerebralTest,
  caseStatusToUpdateTo,
  associatedJudge = 'Chief Judge',
  associatedJudgeId?,
) => {
  return it(`Docket clerk updates case status to ${caseStatusToUpdateTo}`, async () => {
    await docketClerkUpdatesCaseStatusToOperation(
      cerebralTest,
      caseStatusToUpdateTo,
      associatedJudge,
      associatedJudgeId,
    );
  });
};
