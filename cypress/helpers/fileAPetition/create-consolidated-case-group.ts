import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import type {
  CaseStatus,
  ProcedureType,
} from '@shared/business/entities/EntityConstants';
import { loginAsDocketClerk1 } from 'cypress/helpers/authentication/login-as-helpers';
import { addCaseToGroup } from 'cypress/helpers/caseDetail/add-case-to-group';
import { updateCaseStatus } from 'cypress/helpers/caseDetail/caseInformation/update-case-status';
import { goToCase } from 'cypress/helpers/caseDetail/go-to-case';
import { createAndServePaperPetition } from 'cypress/helpers/fileAPetition/create-and-serve-paper-petition';
import { createTestCaseGroup } from './create-test-case-group';
import type {
  CypressTestCaseGroup,
  CypressTestCaseGroupOptions,
} from '../cypressTasks/postgres/testCaseFixtures';

export type GroupInfoType = CypressTestCaseGroup;

type ConsolidatedGroupOptions = {
  includeApwDocument?: boolean;
  caseStatus?: CaseStatus;
  leadCaseJudge?: string;
  memberCaseJudge?: string;
  procedureType?: ProcedureType;
  trialLocation?: string;
  numberOfMemberCases?: number;
  leadYearReceived?: string;
  memberYearReceived?: string;
};

type ConsolidatedGroupUiOptions = ConsolidatedGroupOptions & { useUI: true };

type ConsolidatedGroupDirectOptions = CypressTestCaseGroupOptions & {
  navigateToCase?: boolean;
  useUI?: false;
};

export function createAndServeConsolidatedGroupViaUI({
  caseStatus = CASE_STATUS_TYPES.generalDocketReadyForTrial,
  leadCaseJudge = '',
  memberCaseJudge = '',
  procedureType = undefined,
  trialLocation = undefined,
  includeApwDocument = undefined,
  numberOfMemberCases = 1,
  leadYearReceived = '2019',
  memberYearReceived = '2023',
}: ConsolidatedGroupOptions): Cypress.Chainable<GroupInfoType> {
  return createAndServePaperPetition({
    yearReceived: leadYearReceived,
    includeApwDocument,
    procedureType,
    trialLocation,
    useUI: true,
  }).then(({ docketNumber: leadDocketNumber }) => {
    cy.wrap<GroupInfoType>({
      leadDocketNumber,
      memberDocketNumbers: [],
    }).as('CONSOLIDATED_GROUP_INFO');

    loginAsDocketClerk1();
    goToCase(leadDocketNumber);
    updateCaseStatus(caseStatus, leadCaseJudge);

    for (let index = 0; index < numberOfMemberCases; index++) {
      createAndServePaperPetition({
        yearReceived: memberYearReceived,
        includeApwDocument,
        procedureType,
        trialLocation,
        useUI: true,
      }).then(({ docketNumber: memberDocketNumber }) => {
        loginAsDocketClerk1();
        goToCase(memberDocketNumber);
        updateCaseStatus(caseStatus, memberCaseJudge);
        addCaseToGroup(leadDocketNumber);

        cy.get<GroupInfoType>('@CONSOLIDATED_GROUP_INFO').then(
          consolidatedGroupInfo => {
            consolidatedGroupInfo.memberDocketNumbers.push(memberDocketNumber);
            cy.wrap<GroupInfoType>(consolidatedGroupInfo).as(
              'CONSOLIDATED_GROUP_INFO',
            );
          },
        );
      });
    }

    return cy.get<GroupInfoType>('@CONSOLIDATED_GROUP_INFO');
  });
}

export function createAndServeConsolidatedGroup(
  options: ConsolidatedGroupUiOptions,
): Cypress.Chainable<GroupInfoType>;
export function createAndServeConsolidatedGroup(
  options?: ConsolidatedGroupDirectOptions,
): Cypress.Chainable<CypressTestCaseGroup>;
export function createAndServeConsolidatedGroup(
  options: ConsolidatedGroupUiOptions | ConsolidatedGroupDirectOptions = {},
): Cypress.Chainable<GroupInfoType> {
  if ('useUI' in options && options.useUI) {
    const {
      useUI: _useUI,
      caseStatus = CASE_STATUS_TYPES.generalDocketReadyForTrial,
      leadCaseJudge = '',
      memberCaseJudge = '',
      procedureType,
      trialLocation,
      includeApwDocument,
      numberOfMemberCases = 1,
      leadYearReceived = '2019',
      memberYearReceived = '2023',
    } = options;

    return createAndServeConsolidatedGroupViaUI({
      caseStatus,
      leadCaseJudge,
      memberCaseJudge,
      procedureType,
      trialLocation,
      includeApwDocument,
      numberOfMemberCases,
      leadYearReceived,
      memberYearReceived,
    });
  }

  const { useUI: _useUI, navigateToCase = true, ...directOptions } = options;
  const fixtureOptions: CypressTestCaseGroupOptions = navigateToCase
    ? {
        caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
        leadCaseJudge: '',
        memberCaseJudge: '',
        includeApwDocument: true,
        numberOfMemberCases: 1,
        petitionerEmail: null,
        leadYearReceived: '2019',
        memberYearReceived: '2023',
        ...directOptions,
      }
    : directOptions;

  return createTestCaseGroup(fixtureOptions).then(group => {
    if (!navigateToCase) {
      return cy.wrap(group);
    }

    cy.wrap(group).as('CONSOLIDATED_GROUP_INFO');
    loginAsDocketClerk1();
    const lastMemberDocketNumber =
      group.memberDocketNumbers[group.memberDocketNumbers.length - 1];
    cy.visit(
      `/case-detail/${lastMemberDocketNumber ?? group.leadDocketNumber}`,
    );
    return cy.get<CypressTestCaseGroup>('@CONSOLIDATED_GROUP_INFO');
  });
}
