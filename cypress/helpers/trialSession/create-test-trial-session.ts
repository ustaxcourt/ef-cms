import {
  SESSION_TYPES,
  TRIAL_SESSION_PROCEEDING_TYPES,
  TrialSessionProceedingType,
  TrialSessionTypes,
} from '@shared/business/entities/EntityConstants';

type TestTrialSessionOptions = {
  associatedSwingTrialSessionId?: string;
  endDate?: string;
  isCalendared?: boolean;
  judge?: string;
  maxCases?: string;
  proceedingType?: TrialSessionProceedingType;
  sessionType?: TrialSessionTypes;
  startDate?: string;
  trialLocation?: string;
};

export const createTestTrialSession = ({
  associatedSwingTrialSessionId,
  endDate = '02/02/2100',
  isCalendared = false,
  judge = 'Carluzzo',
  maxCases = '10',
  proceedingType = TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
  sessionType = SESSION_TYPES.hybrid,
  startDate = '02/02/2099',
  trialLocation = 'Anchorage, Alaska',
}: TestTrialSessionOptions = {}): Cypress.Chainable<{
  trialSessionId: string;
}> => {
  return cy
    .task<{ trialSessionId: string }>('createTestTrialSession', {
      associatedSwingTrialSessionId,
      endDate,
      isCalendared,
      judgeName: judge,
      maxCases: Number(maxCases),
      proceedingType,
      sessionType,
      startDate,
      trialLocation,
    })
    .then(({ trialSessionId }) => {
      cy.visit('/trial-sessions');
      cy.get('[data-testid="new-trial-sessions-tab"]').click();
      return cy.wrap({ trialSessionId });
    });
};
