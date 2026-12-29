import { CaseDTO } from '@shared/business/dto/cases/CaseDTO';
import { userIsDirectlyAssociated } from '@shared/business/entities/cases/Case';
import { PublicCaseResponse } from '@shared/business/dto/cases/PublicCaseResponse';
import { RestrictedCaseResponse } from '@shared/business/dto/cases/RestrictedCaseResponse';
import { state } from '@web-client/presenter/app.cerebral';

/**
 * submit case association request for a respondent
 * @param {object} providers the providers object
 * @param {object} providers.applicationContext the application context
 * @param {object} providers.props the cerebral props object
 * @returns {Promise} async action
 */
export const submitRespondentCaseAssociationRequestAction = async ({
  applicationContext,
  get,
}: ActionProps): Promise<
  CaseDTO | PublicCaseResponse | RestrictedCaseResponse | undefined
> => {
  const caseEntity = get(state.caseDetail);
  const { docketNumber } = get(state.caseDetail);

  const user = get(state.user);

  const { USER_ROLES } = applicationContext.getConstants();

  if (
    user.role === USER_ROLES.irsPractitioner &&
    !userIsDirectlyAssociated({
      aCase: caseEntity,
      userId: user.userId,
    })
  ) {
    return await applicationContext
      .getUseCases()
      .submitCaseAssociationRequestInteractor(applicationContext, {
        docketNumber,
        userId: user.userId,
      });
  }
};
