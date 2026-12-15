import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  PROCEDURE_TYPES_MAP,
} from '@shared/business/entities/EntityConstants';
import type {
  CaseStatus,
  CaseType,
  ProcedureType,
} from '@shared/business/entities/EntityConstants';
import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';
import { loginAsPetitionsClerk1 } from '../authentication/login-as-helpers';
import type { CypressTestCaseGroupOptions } from '../cypressTasks/postgres/testCaseFixtures';

export type TestPaperCaseOptions = {
  caseStatus?: CaseStatus;
  caseType?: CaseType;
  hasVerifiedIrsNotice?: boolean;
  includeInitialCaseStatusHistory?: boolean;
  includeApwDocument?: boolean;
  includeStatistics?: boolean;
  leadCaseJudge?: string;
  associatePetitionerWithUser?: boolean;
  name?: string;
  petitionerEmail?: string | null;
  procedureType?: ProcedureType;
  receivedAt?: string;
  remoteTrialGranted?: boolean;
  remoteTrialGrantedDate?: string;
  trialLocation?: string;
  yearReceived?: string;
};

export const createTestPaperCase = ({
  caseStatus = CASE_STATUS_TYPES.generalDocket,
  caseType = CASE_TYPES_MAP.cdp,
  hasVerifiedIrsNotice,
  includeInitialCaseStatusHistory = false,
  includeApwDocument = true,
  includeStatistics = true,
  leadCaseJudge,
  associatePetitionerWithUser = false,
  name = `rick james ${getCurrentDateTimeInMillis()}`,
  petitionerEmail = 'petitioner@example.com',
  procedureType = PROCEDURE_TYPES_MAP.regular,
  receivedAt,
  remoteTrialGranted,
  remoteTrialGrantedDate,
  trialLocation = 'Birmingham, Alabama',
  yearReceived = '2020',
}: TestPaperCaseOptions = {}): Cypress.Chainable<{
  docketNumber: string;
  name: string;
}> => {
  const options: CypressTestCaseGroupOptions = {
    caseStatus,
    caseType,
    hasVerifiedIrsNotice,
    includeInitialCaseStatusHistory,
    leadCaseJudge,
    includeApwDocument,
    includeStatistics,
    associatePetitionerWithUser,
    numberOfMemberCases: 0,
    petitionerEmail,
    petitionerName: name,
    procedureType,
    receivedAt,
    remoteTrialGranted,
    remoteTrialGrantedDate,
    trialLocation,
    yearReceived,
  };

  loginAsPetitionsClerk1();
  return cy
    .task<{ leadDocketNumber: string }>('createCypressTestCaseGroup', options)
    .then(({ leadDocketNumber }) => {
      cy.visit(`/case-detail/${leadDocketNumber}`);
      cy.get('[data-testid="case-status"]').should('be.visible');
      return cy.wrap({ docketNumber: leadDocketNumber, name });
    });
};
