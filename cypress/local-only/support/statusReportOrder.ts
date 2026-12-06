import { CASE_STATUS_TYPES } from '../../../shared/src/business/entities/EntityConstants';
import {
  FORMATS,
  formatNow,
} from '../../../shared/src/business/utilities/DateHandler';
import { createStatusReport } from '../../helpers/caseDetail/docketRecord/courtIssuedFiling/create-status-report-order';
import { sendMessageOnCase } from '../../helpers/messages/send-message-on-case';
import { createAndServeConsolidatedGroup } from '../../helpers/fileAPetition/create-consolidated-case-group';
import { createAndServePaperPetition } from '../../helpers/fileAPetition/create-and-serve-paper-petition';
import { loginAsPetitionsClerk1 } from '../../helpers/authentication/login-as-helpers';
import { calendarTrialSession } from '../../helpers/trialSession/calendar-trial-session';
import { createTrialSession } from '../../helpers/trialSession/create-trial-session';
import { scheduleTrialSession } from '../../helpers/trialSession/schedule-trial-session';
import { updateCaseStatus } from '../../helpers/caseDetail/caseInformation/update-case-status';

export const createFreshStatusReportCase = (): Cypress.Chainable<string> => {
  return createAndServePaperPetition().then(({ docketNumber }) => {
    createStatusReport(docketNumber);
    return cy.wrap(docketNumber);
  });
};

export const createFreshStatusReportCaseWithMessage =
  (): Cypress.Chainable<string> => {
    return createFreshStatusReportCase().then(docketNumber => {
      cy.visit(`/case-detail/${docketNumber}`);
      cy.get('#tab-document-view').click();

      return getStatusReportDocketEntry().then(({ docketEntryId }) => {
        sendMessageOnCase({
          attachmentDocumentIds: [docketEntryId],
          docketNumber,
          subject: 'Status Report',
          to: {
            section: 'Chambers',
            chambers: 'colvinsChambers',
            recipient: 'Judge Colvin',
          },
        });
        return cy.wrap(docketNumber);
      });
    });
  };

export const createFreshScheduledStatusReportCase =
  (): Cypress.Chainable<string> => {
    loginAsPetitionsClerk1();
    return createTrialSession().then(({ trialSessionId }) => {
      return createFreshStatusReportCase().then(docketNumber => {
        updateCaseStatus(CASE_STATUS_TYPES.generalDocketReadyForTrial);
        calendarTrialSession(trialSessionId);
        scheduleTrialSession(docketNumber, trialSessionId);
        return cy.wrap(docketNumber);
      });
    });
  };

export const createFreshScheduledStatusReportCaseWithMessage =
  (): Cypress.Chainable<string> => {
    loginAsPetitionsClerk1();
    return createTrialSession().then(({ trialSessionId }) => {
      return createFreshStatusReportCaseWithMessage().then(docketNumber => {
        updateCaseStatus(CASE_STATUS_TYPES.generalDocketReadyForTrial);
        calendarTrialSession(trialSessionId);
        scheduleTrialSession(docketNumber, trialSessionId);
        return cy.wrap(docketNumber);
      });
    });
  };

export const createFreshConsolidatedStatusReportCase = (
  numberOfMemberCases: number,
): Cypress.Chainable<{
  leadDocketNumber: string;
  memberDocketNumbers: string[];
}> => {
  return createAndServeConsolidatedGroup({ numberOfMemberCases }).then(
    group => {
      createStatusReport(group.leadDocketNumber);
      return cy.wrap(group);
    },
  );
};

export const createFreshScheduledConsolidatedStatusReportCase = (
  numberOfMemberCases: number,
): Cypress.Chainable<{
  leadDocketNumber: string;
  memberDocketNumbers: string[];
}> => {
  loginAsPetitionsClerk1();
  return createTrialSession().then(({ trialSessionId }) => {
    return createFreshConsolidatedStatusReportCase(numberOfMemberCases).then(
      group => {
        updateCaseStatus(CASE_STATUS_TYPES.generalDocketReadyForTrial);
        calendarTrialSession(trialSessionId);
        scheduleTrialSession(group.leadDocketNumber, trialSessionId);
        return cy.wrap(group);
      },
    );
  });
};

export const getStatusReportDocketEntry = (): Cypress.Chainable<{
  docketEntryId: string;
  index: number;
}> => {
  return cy
    .contains('button[data-entry-id]', 'Status Report')
    .should('be.visible')
    .then($entry => {
      const docketEntryId = $entry.attr('data-entry-id');
      const indexText = $entry.find('.grid-col-2').first().text().trim();
      const index = Number(indexText);

      if (!docketEntryId || !indexText || !Number.isInteger(index)) {
        throw new Error(
          'Unable to find the status report docket entry details',
        );
      }

      return { docketEntryId, index };
    });
};

export const getStatusReportMessageId = (): Cypress.Chainable<string> => {
  cy.get('#tab-case-messages').click();

  return cy
    .contains('a', 'Status Report')
    .should('be.visible')
    .invoke('attr', 'href')
    .then(href => {
      const messageId = href?.match(/\/message-detail\/([^/]+)/)?.[1];

      if (!messageId) {
        throw new Error('Unable to find the status report message ID');
      }

      return messageId;
    });
};

export const expectedPdfLines = (statusReportIndex: number): string[] => [
  `On July 8, 2025, a status report was filed (doc. no. ${statusReportIndex}). For cause, it is`,
  `ORDERED that the parties shall file a further status report by ${formatNow(FORMATS.MONTH_DAY_YEAR)}. It is further`,
  'ORDERED that this case is stricken from the trial session. It is further',
  'ORDERED that jurisdiction is retained by the undersigned. It is further',
  'ORDERED that Here is my additional order text.',
];

export const selectAllOptionsInForm = (): void => {
  cy.get('#order-type-status-report').check({ force: true });
  cy.get('#status-report-due-date-picker').type(formatNow(FORMATS.MMDDYYYY));
  cy.get('#stricken-from-trial-sessions').check({ force: true });
  cy.get('#jurisdiction-retained').check({ force: true });
  cy.get('#additional-order-text-array-0').type(
    'Here is my additional order text.',
  );
};

export const getLastDraftOrderElementFromDrafts = (): Cypress.Chainable<
  JQuery<HTMLElement>
> => {
  return cy.get('button:contains(Order)').last();
};

export const getLastDraftOrderElementIndexFromDrafts =
  (): Cypress.Chainable<number> => {
    return cy
      .get('[data-testid="drafts-tab-title"]')
      .should('be.visible')
      .then(() => {
        return cy.get('body').then($body => {
          const lastOrderButton = $body.find('button:contains(Order)').last();
          return lastOrderButton.length ? lastOrderButton.index() : -1;
        });
      });
  };
