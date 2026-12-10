import { loginAsPetitionsClerk1 } from '../../../../helpers/authentication/login-as-helpers';
import { createTestTrialSession as createTrialSession } from '../../../../helpers/trialSession/create-test-trial-session';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { createTestPaperCase } from '../../../../helpers/fileAPetition/create-test-paper-case';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import {
  CASE_TYPES_MAP,
  PROCEDURE_TYPES_MAP,
  SESSION_TYPES,
} from '@shared/business/entities/EntityConstants';

describe('Trial Session Blocked Cases', () => {
  const trialLocation = `Phoenix, Arizona`;

  beforeEach(() => {
    loginAsPetitionsClerk1();
    createTrialSession({
      trialLocation,
      sessionType: SESSION_TYPES.small,
      startDate: '12/12/2099',
      endDate: '12/13/2099',
      judge: 'Cohen',
      maxCases: '3',
    });
  });

  it('should automatically block case when APW is included in paper petition and verify blocked label is present', () => {
    createAndServePaperPetition({
      procedureType: 'Small',
      trialLocation,
      caseType: 'Other',
      yearReceived: '2019',
      includeApwDocument: true,
    }).then(({ docketNumber }) => {
      goToCase(docketNumber);

      cy.get('[data-testid="tab-tracked-items"]').click();
      cy.get('[data-testid="pending-report-tab"]').click();
      cy.get('[data-testid="blocked-case-icon"]').should('exist');
      cy.get(
        `[data-testid="${docketNumber}_Application for Waiver of Filing Fee"]`,
      ).should('exist');
    });
  });

  it('should verify case appears in pending reports when APW is included', () => {
    createTestPaperCase({
      procedureType: PROCEDURE_TYPES_MAP.small,
      trialLocation,
      caseType: CASE_TYPES_MAP.other,
      yearReceived: '2019',
    }).then(({ docketNumber }) => {
      cy.visit('/reports');
      cy.get('[data-testid="dropdown-select-report"]').click();
      cy.get('[data-testid="select-pending-report"]').click();
      cy.get('[data-testid="dropdown-select-judge"]').select('Chief Judge');

      cy.get('[data-testid="display-pending-report-table"]').should(
        'contain',
        docketNumber,
      );
    });
  });
});
