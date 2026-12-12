import { loginAsPetitionsClerk1 } from '../../../../helpers/authentication/login-as-helpers';
import { createTestTrialSession as createTrialSession } from '../../../../helpers/trialSession/create-test-trial-session';
import { calendarTrialSession } from '../../../../helpers/trialSession/calendar-trial-session';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import {
  CASE_STATUS_TYPES,
  CASE_TYPES_MAP,
  PROCEDURE_TYPES_MAP,
  SESSION_TYPES,
} from '@shared/business/entities/EntityConstants';
import {
  formatNow,
  FORMATS,
  getCurrentDateTimeInMillis,
} from '@shared/business/utilities/DateHandler';

describe('Trial Session Eligible Cases Journey', () => {
  const trialLocation = `Phoenix, Arizona`;

  it('should create trial session and cases, then verify eligible cases are properly assigned', () => {
    const setup = {
      createdDocketNumbers: [] as string[],
      trialSessionId: '',
    };

    loginAsPetitionsClerk1();
    createTrialSession({
      trialLocation,
      sessionType: SESSION_TYPES.small,
      startDate: '12/12/2099',
      endDate: '12/13/2099',
      judge: 'Cohen',
      maxCases: '3',
    }).then(({ trialSessionId: createdTrialSessionId }) => {
      setup.trialSessionId = createdTrialSessionId;
    });

    createAndServePaperPetition({
      caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
      procedureType: PROCEDURE_TYPES_MAP.small,
      trialLocation,
      caseType: CASE_TYPES_MAP.passport,
      yearReceived: '2019',
      includeApwDocument: false,
    })
      .then(({ docketNumber }) => {
        setup.createdDocketNumbers.push(docketNumber);
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          procedureType: PROCEDURE_TYPES_MAP.small,
          trialLocation,
          yearReceived: '2019',
          caseType: CASE_TYPES_MAP.other,
          includeApwDocument: false,
        });
      })
      .then(({ docketNumber }) => {
        setup.createdDocketNumbers.push(docketNumber);
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          procedureType: PROCEDURE_TYPES_MAP.regular,
          trialLocation,
          yearReceived: '2019',
          includeApwDocument: false,
        });
      })
      .then(({ docketNumber }) => {
        setup.createdDocketNumbers.push(docketNumber);
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          procedureType: PROCEDURE_TYPES_MAP.small,
          trialLocation,
          caseType: CASE_TYPES_MAP.cdp,
          yearReceived: '2019',
          includeApwDocument: false,
        });
      })
      .then(({ docketNumber }) => {
        setup.createdDocketNumbers.push(docketNumber);
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          procedureType: PROCEDURE_TYPES_MAP.small,
          trialLocation,
          caseType: CASE_TYPES_MAP.passport,
          yearReceived: '2019',
          includeApwDocument: false,
        });
      })
      .then(({ docketNumber }) => {
        setup.createdDocketNumbers.push(docketNumber);
      });

    cy.then(() => {
      loginAsPetitionsClerk1();

      cy.visit(`/trial-session-detail/${setup.trialSessionId}`);

      cy.get('table#upcoming-sessions').within(() => {
        cy.get('tr').should('contain', setup.createdDocketNumbers[3]); // Case #4
        cy.get('tr').should('contain', setup.createdDocketNumbers[4]); // Case #5
        cy.get('tr').should('contain', setup.createdDocketNumbers[0]); // Case #1
        cy.get('tr').should('contain', setup.createdDocketNumbers[1]); // Case #2
      });
    });

    cy.then(() => {
      loginAsPetitionsClerk1();

      cy.visit(`/trial-session-detail/${setup.trialSessionId}`);

      cy.get('table#upcoming-sessions');

      cy.get(
        `label[for="qc-complete-${setup.createdDocketNumbers[3]}"]`,
      ).click();
      cy.get(
        `label[for="qc-complete-${setup.createdDocketNumbers[4]}"]`,
      ).click();
      cy.get(
        `label[for="qc-complete-${setup.createdDocketNumbers[0]}"]`,
      ).click();
      cy.get(
        `label[for="qc-complete-${setup.createdDocketNumbers[1]}"]`,
      ).click();
    });

    cy.then(() => {
      calendarTrialSession(setup.trialSessionId);
      cy.get('[data-testid^="warning-alert"]').should('exist');
    });

    cy.then(() => {
      loginAsPetitionsClerk1();
      cy.visit(`/trial-session-detail/${setup.trialSessionId}`);

      cy.get('table#open-cases').within(() => {
        cy.get('tr').should('contain', setup.createdDocketNumbers[0]);
        cy.get('tr').should('contain', setup.createdDocketNumbers[3]);
        cy.get('tr').should('contain', setup.createdDocketNumbers[4]);
      });
    });

    cy.then(() => {
      goToCase(setup.createdDocketNumbers[0]);
      cy.get('[data-testid="case-status"]').should('be.visible');
      cy.get('[data-testid="case-status"]').should(
        'contain',
        CASE_STATUS_TYPES.calendared,
      );
      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('[data-testid="trial-session-location-link"]')
        .should('be.visible')
        .and('contain', trialLocation);

      // Case #2 - should NOT be calendared
      goToCase(setup.createdDocketNumbers[3]);
      cy.get('[data-testid="case-status"]').should(
        'contain',
        CASE_STATUS_TYPES.calendared,
      );
      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('[data-testid="trial-session-location-link"]').should(
        'contain',
        trialLocation,
      );

      // Case #3 - should NOT be calendared
      goToCase(setup.createdDocketNumbers[4]);
      cy.get('[data-testid="case-status"]').should(
        'contain',
        CASE_STATUS_TYPES.calendared,
      );
      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('[data-testid="trial-session-location-link"]').should(
        'contain',
        trialLocation,
      );

      // Case #4 - should be calendared
      goToCase(setup.createdDocketNumbers[1]);
      cy.get('[data-testid="case-status"]').should(
        'contain',
        CASE_STATUS_TYPES.generalDocketReadyForTrial,
      );

      // Case #5 - should be calendared
      goToCase(setup.createdDocketNumbers[2]);
      cy.get('[data-testid="case-status"]').should(
        'contain',
        CASE_STATUS_TYPES.generalDocketReadyForTrial,
      );
    });

    // // Step 12: Test removing and re-adding a case from trial session
    cy.then(() => {
      goToCase(setup.createdDocketNumbers[0]);

      // Remove case from trial session
      cy.get('[data-testid="tab-case-information"]').click();
      cy.get('#edit-case-trial-information-btn').click();
      cy.get('#remove-from-trial-session-btn').click();
      cy.get(
        '[data-testid="remove-from-trial-session-disposition-textarea"]',
      ).type('testing');
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.get('[data-testid^="success-alert"]').should('exist');

      // Verify case is no longer calendared
      cy.get('[data-testid="case-status"]').should(
        'not.contain',
        CASE_STATUS_TYPES.calendared,
      );

      // Add case back to trial session
      cy.get('[data-testid="add-to-trial-session-btn"]').click();
      cy.get('[data-testid="trial-session-select"]').select(
        setup.trialSessionId,
      );
      cy.get('[data-testid="modal-button-confirm"]').click();
      cy.get('[data-testid="success-alert"]').should('exist');

      // Verify case is calendared again
      cy.get('[data-testid="case-status"]').should(
        'contain',
        CASE_STATUS_TYPES.calendared,
      );
    });
  });

  it('should include small and regular cases in Hybrid and Hybrid-S sessions', () => {
    const docketNumbers: string[] = [];
    const hybridTrialLocation = `Despacito, Texas, ${getCurrentDateTimeInMillis()}`;
    let hybridTrialSessionId = '';
    let hybridSmallTrialSessionId = '';

    loginAsPetitionsClerk1();
    createTrialSession({
      trialLocation: hybridTrialLocation,
      sessionType: SESSION_TYPES.hybrid,
      startDate: '12/12/2099',
      endDate: '12/13/2099',
      judge: 'Cohen',
      maxCases: '2',
    })
      .then(({ trialSessionId }) => {
        hybridTrialSessionId = trialSessionId;
        return createTrialSession({
          trialLocation: hybridTrialLocation,
          sessionType: SESSION_TYPES.hybridSmall,
          startDate: '12/12/2099',
          endDate: '12/13/2099',
          judge: 'Cohen',
          maxCases: '2',
        });
      })
      .then(({ trialSessionId }) => {
        hybridSmallTrialSessionId = trialSessionId;
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          caseType: CASE_TYPES_MAP.deficiency,
          includeApwDocument: false,
          procedureType: PROCEDURE_TYPES_MAP.small,
          trialLocation: hybridTrialLocation,
          yearReceived: '2019',
        });
      })
      .then(({ docketNumber }) => {
        docketNumbers.push(docketNumber);
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          caseType: CASE_TYPES_MAP.deficiency,
          includeApwDocument: false,
          procedureType: PROCEDURE_TYPES_MAP.regular,
          trialLocation: hybridTrialLocation,
          yearReceived: '2019',
        });
      })
      .then(({ docketNumber }) => {
        docketNumbers.push(docketNumber);
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          caseType: CASE_TYPES_MAP.deficiency,
          includeApwDocument: false,
          procedureType: PROCEDURE_TYPES_MAP.small,
          trialLocation: hybridTrialLocation,
          yearReceived: '2019',
        });
      })
      .then(({ docketNumber }) => {
        docketNumbers.push(docketNumber);
        if (docketNumbers.length !== 3) {
          throw new Error('Expected to create three trial-eligible cases');
        }

        [hybridTrialSessionId, hybridSmallTrialSessionId].forEach(
          (trialSessionId: string): void => {
            loginAsPetitionsClerk1();
            cy.visit(`/trial-session-detail/${trialSessionId}`);
            cy.get('[data-testid^="table-row-"]').should('have.length', 3);
            docketNumbers.forEach((number: string): void => {
              cy.get(`[data-testid="table-row-${number}"]`).should('exist');
            });
          },
        );

        const [firstDocketNumber, secondDocketNumber, thirdDocketNumber] =
          docketNumbers;
        if (!firstDocketNumber || !secondDocketNumber || !thirdDocketNumber) {
          throw new Error(
            'Expected to retain all trial-eligible docket numbers',
          );
        }

        loginAsPetitionsClerk1();
        cy.visit(`/trial-session-detail/${hybridTrialSessionId}`);
        [firstDocketNumber, secondDocketNumber].forEach(
          (number: string): void => {
            cy.get(`[data-testid="qc-complete-${number}"]`).check({
              force: true,
            });
          },
        );

        calendarTrialSession(hybridTrialSessionId);
        cy.get('[data-testid^="warning-alert"]').should('exist');

        goToCase(firstDocketNumber);
        cy.get('[data-testid="case-status"]').should(
          'contain',
          CASE_STATUS_TYPES.calendared,
        );
        goToCase(secondDocketNumber);
        cy.get('[data-testid="case-status"]').should(
          'contain',
          CASE_STATUS_TYPES.calendared,
        );
        goToCase(thirdDocketNumber);
        cy.get('[data-testid="case-status"]').should(
          'contain',
          CASE_STATUS_TYPES.generalDocketReadyForTrial,
        );
      });
  });

  it('should create trial session and cases, then verify eligible cases granted remote motion have an indicator', () => {
    const setup = {
      docketNumber: '',
      docketNumberMotr: '',
      trialSessionId: '',
    };

    loginAsPetitionsClerk1();
    createTrialSession({
      trialLocation,
      sessionType: SESSION_TYPES.small,
      startDate: '12/12/2099',
      endDate: '12/13/2099',
      judge: 'Cohen',
      maxCases: '3',
    }).then(({ trialSessionId: createdTrialSessionId }) => {
      setup.trialSessionId = createdTrialSessionId;
    });

    createAndServePaperPetition({
      caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
      procedureType: PROCEDURE_TYPES_MAP.small,
      trialLocation,
      caseType: CASE_TYPES_MAP.other,
      yearReceived: '2019',
      includeApwDocument: false,
    })
      .then(({ docketNumber }) => {
        setup.docketNumber = docketNumber;
        return createAndServePaperPetition({
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          procedureType: PROCEDURE_TYPES_MAP.small,
          trialLocation,
          yearReceived: '2019',
          caseType: CASE_TYPES_MAP.other,
          includeApwDocument: false,
          remoteTrialGranted: true,
          remoteTrialGrantedDate: formatNow(FORMATS.ISO),
        });
      })
      .then(({ docketNumber }) => {
        setup.docketNumberMotr = docketNumber;
        cy.get('[data-testid="trial-session-link"]').click();
      });

    cy.then(() => {
      cy.get('[data-testid="new-trial-sessions-tab"] span.button-text').click();
      cy.get(
        `[data-testid="trial-location-link-${setup.trialSessionId}"]`,
      ).click();
    });

    cy.then(() => {
      cy.get(
        `[data-testid="table-row-${setup.docketNumberMotr}"] [data-testid="laptop"]`,
      ).should('be.visible');
    });

    cy.then(() => {
      cy.get(
        `[data-testid="table-row-${setup.docketNumber}"] [data-testid="laptop"]`,
      ).should('not.be.visible');
    });
  });
});
