import { CASE_STATUS_TYPES } from '@shared/business/entities/EntityConstants';
import { INTERNAL_FILING_EVENTS } from '@shared/business/entities/docketEntry/internalFilingEvents';
import { createAndServeConsolidatedGroup } from '../../../../helpers/fileAPetition/create-consolidated-case-group';
import { createAndServePaperPetition } from '../../../../helpers/fileAPetition/create-and-serve-paper-petition';
import { externalUserCreatesElectronicCase } from '../../../../helpers/fileAPetition/petitioner-creates-electronic-case';
import {
  createMessage,
  enterSubject,
  fillOutMessageField,
  openCompleteAndSendMessageDialog,
  progressIndicatorDoesNotExist,
  selectRecipient,
  selectSection,
  sendMessage,
} from '../../../support/pages/document-qc';
import {
  getCaseStatusFilter,
  messagesShouldBeFiltered,
  selectsCaseStatusFilterNew,
} from '../../../support/pages/dashboard';
import { goToCase } from '../../../../helpers/caseDetail/go-to-case';
import {
  loginAsAdc,
  loginAsAdmissionsClerk,
  loginAsColvin,
  loginAsColvinChambers,
  loginAsDocketClerk,
  loginAsPetitioner,
  loginAsPetitionsClerk,
  loginAsReportersOffice,
  loginAsTrialClerk,
} from '../../../../helpers/authentication/login-as-helpers';
import { createOrder } from '../../../../helpers/caseDetail/docketRecord/courtIssuedFiling/create-order-and-decision';
import { petitionsClerkQcsAndServesElectronicCase } from '../../../../helpers/documentQC/petitions-clerk-qcs-and-serves-electronic-case';
import { petitionerFilesDocumentForDocketClerkQc } from '../../../../helpers/caseDetail/docketRecord/electronicFiling/petitioner-files-and-docket-clerk-completes-document-qc';

describe('Messages', () => {
  const createFreshNewCase = (): Cypress.Chainable<string> => {
    return createAndServeConsolidatedGroup({
      navigateToCase: false,
      caseStatus: CASE_STATUS_TYPES.new,
      includeApwDocument: false,
      numberOfMemberCases: 0,
    }).then(({ leadDocketNumber: docketNumber }) => {
      loginAsDocketClerk();
      goToCase(docketNumber);
      cy.get('[data-testid="case-status"]').should(
        'have.text',
        CASE_STATUS_TYPES.new,
      );
      return cy.wrap(docketNumber);
    });
  };

  const createFreshCalendaredCase = (): Cypress.Chainable<string> => {
    return cy
      .task<{ trialSessionId: string }>('createTestTrialSession', {
        endDate: '02/02/2100',
        isCalendared: true,
        judgeName: 'Colvin',
        startDate: '02/02/2099',
        trialLocation: 'Anchorage, Alaska',
      })
      .then(({ trialSessionId }) =>
        createAndServeConsolidatedGroup({
          navigateToCase: false,
          caseStatus: CASE_STATUS_TYPES.generalDocketReadyForTrial,
          includeApwDocument: false,
          numberOfMemberCases: 0,
          trialLocation: 'Anchorage, Alaska',
          trialSessionId,
        }).then(({ leadDocketNumber: docketNumber }) => {
          loginAsDocketClerk();
          goToCase(docketNumber);
          cy.get('[data-testid="case-status"]').should(
            'have.text',
            CASE_STATUS_TYPES.calendared,
          );
          return cy.wrap(docketNumber);
        }),
      );
  };

  describe('Message filtering', () => {
    describe('Docket clerk completes qc and sends a message', () => {
      it('should complete a docket entry needing qc and send a message', () => {
        const primaryFilerName = 'Messages QC Petitioner';
        loginAsPetitioner();
        externalUserCreatesElectronicCase(primaryFilerName).then(
          docketNumber => {
            petitionsClerkQcsAndServesElectronicCase(docketNumber);
            petitionerFilesDocumentForDocketClerkQc({
              docketNumber,
              documentType: 'Motion to Dismiss',
              primaryFilerName,
            });
            openCompleteAndSendMessageDialog();
            selectSection('ADC');
            selectRecipient('Test ADC');
            fillOutMessageField();
            sendMessage();
            progressIndicatorDoesNotExist();
          },
        );
      });
    });

    describe('Docket clerk creates and sends a message on a "Calendared" case', () => {
      it('should go to case detail and open the dialog to create a new message', () => {
        createFreshCalendaredCase().then(() => {
          createMessage();
          selectSection('ADC');
          selectRecipient('Test ADC');
          enterSubject();
          fillOutMessageField();
          sendMessage();
          progressIndicatorDoesNotExist();
        });
      });
    });

    describe('Docket clerk creates and sends a message on a "New" case', () => {
      it('should go to case detail and open the dialog to create a new message', () => {
        createFreshNewCase().then(() => {
          createMessage();
          selectSection('ADC');
          selectRecipient('Test ADC');
          enterSubject();
          fillOutMessageField();
          sendMessage();
          progressIndicatorDoesNotExist();
        });
      });
    });

    describe('Docket clerk creates and attaches a document and sends a message on a "New" case', () => {
      it('should go to case detail and open the dialog to create a new message with an attachment', () => {
        cy.intercept('POST', '**/messages').as('createMessage');
        const motionType = 'Motion to Dismiss';
        const motionEvent = INTERNAL_FILING_EVENTS['Motion'].find(
          event => event.documentType === motionType,
        );
        if (!motionEvent) {
          throw new Error(`Unknown motion document type: ${motionType}`);
        }

        createFreshNewCase().then(docketNumber => {
          cy.task<{ docketNumber: string; motionDocketEntryId: string }>(
            'createCypressTestMotionResponseCase',
            {
              dateReceived: '01/02/2020',
              motionType: motionEvent.documentType,
            },
          )
            .then(({ docketNumber: sourceDocketNumber }) =>
              cy.task<null>('cloneCypressTestDocketEntriesToCaseGroup', {
                sourceGroup: {
                  leadDocketNumber: sourceDocketNumber,
                  memberDocketNumbers: [],
                },
                targetGroup: {
                  leadDocketNumber: docketNumber,
                  memberDocketNumbers: [],
                },
              }),
            )
            .then(() =>
              cy.visit(`/case-detail/${docketNumber}`).then(window => {
                cy.stub(window, 'open').as('windowOpen');
              }),
            )
            .then(() =>
              cy.task<{ docketEntryId: string }[]>(
                'getDocketEntryIdsByDocketNumberAndEventCode',
                { docketNumber, eventCode: motionEvent.eventCode },
              ),
            )
            .then(motionDocketEntryIds => {
              const docketEntryId = motionDocketEntryIds[0]?.docketEntryId;
              if (!docketEntryId) {
                throw new Error(
                  `No ${motionType} docket entry found for ${docketNumber}`,
                );
              }

              createMessage();
              selectSection('ADC');
              selectRecipient('Test ADC');
              enterSubject();
              fillOutMessageField();

              cy.get('[data-testid="select-document"]').select(docketEntryId);
              cy.get(
                `[data-testid="open-message-attachment-document-${docketEntryId}"]`,
              ).click();
              cy.get('@windowOpen').should('have.been.called');
              sendMessage();
              cy.wait('@createMessage').then(intercept => {
                const messageId = intercept.response?.body.messageId;
                if (!messageId) {
                  throw new Error(
                    'Message creation response did not include a message ID',
                  );
                }

                loginAsAdc();
                cy.visit(
                  `/messages/${docketNumber}/message-detail/${messageId}`,
                ).then(window => {
                  cy.stub(window, 'open').as('windowOpen');
                });
                cy.get('#button-reply').click();
                cy.get(
                  `[data-testid="open-message-attachment-document-${docketEntryId}"]`,
                ).click();
                cy.get('@windowOpen').should('have.been.called');
              });
            });
        });
      });

      it('should not show link for a deleted draft document', () => {
        cy.intercept('POST', '**/messages').as('createMessage');
        cy.intercept('POST', '**/sign').as('signDocument');

        createFreshCalendaredCase().then(docketNumber => {
          createOrder({
            contents: 'This will be deleted',
            title: 'Order to Delete',
          });
          cy.wait('@signDocument').then(interceptSign => {
            const docketEntryId =
              interceptSign.response?.body.signedDocketEntryId;
            if (!docketEntryId) {
              throw new Error(
                'Order signing response did not include a docket entry ID',
              );
            }

            createMessage();
            selectSection('ADC');
            selectRecipient('Test ADC');
            enterSubject();
            fillOutMessageField();

            cy.get('[data-testid="select-document"]').select(docketEntryId);

            sendMessage();
            cy.wait('@createMessage').then(interceptMessage => {
              const messageId = interceptMessage.response?.body.messageId;
              if (!messageId) {
                throw new Error(
                  'Message creation response did not include a message ID',
                );
              }

              loginAsAdc();
              cy.visit(`/case-detail/${docketNumber}`);
              cy.get('[data-testid="tab-drafts"] span.button-text').click();
              cy.contains(
                '[data-testid^="docket-entry-description-"]',
                'Order to Delete',
              ).click();
              cy.get('#delete-pdf').click();
              cy.get('[data-testid="modal-button-confirm"]').click();
              cy.visit(`/messages/${docketNumber}/message-detail/${messageId}`);
              cy.get('#button-reply').click();
              cy.get(
                `[data-testid="message-attachment-document-${docketEntryId}"]`,
              ).should('not.match', 'a');
            });
          });
        });
      });
    });

    describe('ADC views messages', () => {
      it('should be able to filter messages', () => {
        loginAsAdc();
        getCaseStatusFilter();
        selectsCaseStatusFilterNew();
        messagesShouldBeFiltered();
      });
    });
  });

  const DOCKET_CLERK_ID = '1805d1ab-18d0-43ec-bafb-654e83405416';

  describe('Message sorting', () => {
    const createMessageSortingFixture = (): Cypress.Chainable<string> => {
      return cy
        .task<{ docketNumber: string }>(
          'createCypressTestMessageSortingFixture',
        )
        .then(({ docketNumber }) => cy.wrap(docketNumber));
    };

    const openMessagesInboxAsDocketClerk = (): void => {
      loginAsDocketClerk();
      cy.visit('/messages/my/inbox');
    };

    const openMessagesInboxAsPetitionsClerk = (): void => {
      loginAsPetitionsClerk();
      cy.visit('/messages/my/inbox');
    };

    const openSectionMessages = (): void => {
      cy.get('[data-testid="switch-to-section-messages-button"]').click();
    };

    it('should allow a docket clerk to complete sent messages', () => {
      createAndServePaperPetition({ includeApwDocument: false }).then(
        ({ docketNumber }) => {
          sendMessagesToCompletedTab(DOCKET_CLERK_ID);
          openMessagesInboxAsDocketClerk();
          cy.get('[data-testid="messages-completed-tab"]').click();

          cy.get(
            `[data-testid="messages-individual-completed-docketNumber-cell"]:contains("${docketNumber}")`,
          ).should($cells => {
            const subjects = $cells
              .toArray()
              .map(cell =>
                cell.parentElement
                  ?.querySelector('.message-document-title')
                  ?.textContent?.trim(),
              );

            expect(subjects).to.have.members([
              'Complete 1',
              'Complete 2',
              'Complete 3',
            ]);
          });
        },
      );
    });

    it('should sort the individual inbox and completed message tables for a fresh case', () => {
      createMessageSortingFixture().then(docketNumber => {
        openMessagesInboxAsDocketClerk();

        cy.get(
          '[data-testid="messages-individual-inbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
          queueType: 'individual',
        });
        cy.get(
          '[data-testid="messages-individual-inbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
          queueType: 'individual',
        });

        openMessagesInboxAsDocketClerk();

        cy.get(
          '[data-testid="messages-individual-inbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
          queueType: 'individual',
        });
        cy.get(
          '[data-testid="messages-individual-inbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
          queueType: 'individual',
        });

        cy.get('[data-testid="messages-completed-tab"]').click();
        cy.get(
          '[data-testid="messages-individual-completed-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: true,
          prefix: 'Complete',
          queueType: 'individual',
        });
        cy.get(
          '[data-testid="messages-individual-completed-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: false,
          prefix: 'Complete',
          queueType: 'individual',
        });

        cy.get(
          '[data-testid="messages-individual-completed-completedAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: true,
          prefix: 'Complete',
          queueType: 'individual',
        });
        cy.get(
          '[data-testid="messages-individual-completed-completedAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: false,
          prefix: 'Complete',
          queueType: 'individual',
        });
      });
    });

    it('should sort the individual outbox table for a fresh case', () => {
      createMessageSortingFixture().then(docketNumber => {
        openMessagesInboxAsPetitionsClerk();
        cy.get('[data-testid="messages-outbox-tab"]').click();

        cy.get(
          '[data-testid="messages-individual-outbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
          queueType: 'individual',
        });
        cy.get(
          '[data-testid="messages-individual-outbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
          queueType: 'individual',
        });

        cy.get(
          '[data-testid="messages-individual-outbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
          queueType: 'individual',
        });
        cy.get(
          '[data-testid="messages-individual-outbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
          queueType: 'individual',
        });
      });
    });

    it('should sort the section inbox and completed message tables for a fresh case', () => {
      createMessageSortingFixture().then(docketNumber => {
        openMessagesInboxAsDocketClerk();
        openSectionMessages();

        cy.get(
          '[data-testid="messages-section-inbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
        });
        cy.get(
          '[data-testid="messages-section-inbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
        });

        openMessagesInboxAsDocketClerk();
        openSectionMessages();

        cy.get(
          '[data-testid="messages-section-inbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
        });
        cy.get(
          '[data-testid="messages-section-inbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'inbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
        });

        cy.get('[data-testid="messages-completed-tab"]').click();
        cy.get(
          '[data-testid="messages-section-completed-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: true,
          prefix: 'Complete',
        });
        cy.get(
          '[data-testid="messages-section-completed-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: false,
          prefix: 'Complete',
        });

        cy.get(
          '[data-testid="messages-section-completed-completedAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: true,
          prefix: 'Complete',
        });
        cy.get(
          '[data-testid="messages-section-completed-completedAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'completed',
          docketNumber,
          isAscending: false,
          prefix: 'Complete',
        });
      });
    });

    it('should sort the section outbox table for a fresh case', () => {
      createMessageSortingFixture().then(docketNumber => {
        openMessagesInboxAsPetitionsClerk();
        openSectionMessages();
        cy.get('[data-testid="messages-outbox-tab"]').click();

        cy.get(
          '[data-testid="messages-section-outbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
        });
        cy.get(
          '[data-testid="messages-section-outbox-subject-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
        });

        cy.get(
          '[data-testid="messages-section-outbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: true,
          prefix: 'Subject Line',
        });
        cy.get(
          '[data-testid="messages-section-outbox-createdAt-header-button"]',
        ).click();
        verifySubjectTitleOrder({
          boxType: 'outbox',
          docketNumber,
          isAscending: false,
          prefix: 'Subject Line',
        });
      });
    });
  });

  describe('Message Filters', () => {
    describe('Display', () => {
      [
        loginAsAdc,
        loginAsColvin,
        loginAsDocketClerk,
        loginAsAdmissionsClerk,
        loginAsColvinChambers,
        loginAsTrialClerk,
        loginAsReportersOffice,
        loginAsPetitionsClerk,
      ].forEach(loginFunction => {
        it(`should "${loginFunction.name}" and display the filters for Court User `, () => {
          loginFunction();
          cy.visit('/messages/my/inbox');
          cy.get('[data-testid="table-filters-component"]').should(
            'be.visible',
          );

          cy.get('[data-testid="messages-outbox-tab"]').click();
          cy.get('[data-testid="table-filters-component"]').should(
            'be.visible',
          );

          cy.get('[data-testid="messages-completed-tab"]').click();
          cy.get('[data-testid="table-filters-component"]').should('not.exist');

          cy.get('[data-testid="switch-to-section-messages-button"]').click();
          cy.get('[data-testid="table-filters-component"]').should(
            'be.visible',
          );

          cy.get('[data-testid="messages-outbox-tab"]').click();
          cy.get('[data-testid="table-filters-component"]').should(
            'be.visible',
          );

          cy.get('[data-testid="messages-completed-tab"]').click();
          cy.get('[data-testid="table-filters-component"]').should(
            'be.visible',
          );
        });
      });
    });
  });
});

function verifySubjectTitleOrder({
  boxType,
  docketNumber,
  isAscending,
  prefix,
  queueType = 'section',
}: {
  docketNumber: string;
  queueType?: 'individual' | 'section';
  boxType: 'inbox' | 'outbox' | 'completed';
  prefix: string;
  isAscending: boolean;
}) {
  const expectedRows = isAscending
    ? [`${prefix} 1`, `${prefix} 2`, `${prefix} 3`]
    : [`${prefix} 3`, `${prefix} 2`, `${prefix} 1`];

  cy.get(
    `[data-testid="messages-${queueType}-${boxType}-docketNumber-cell"]:contains("${docketNumber}")`,
  ).should($cells => {
    const rows = $cells
      .toArray()
      .map(cell => {
        return (
          cell.parentElement
            ?.querySelector('.message-document-title')
            ?.textContent?.trim() || ''
        );
      })
      .filter(text => text.includes(prefix));

    expect(rows).to.deep.equal(expectedRows);
  });
}

function sendMessagesToCompletedTab(DOCKET_CLERK_ID: string) {
  for (let i = 0; i < 3; i++) {
    cy.get('[data-testid="case-detail-menu-button"]').click();
    cy.get('[data-testid="menu-button-add-new-message"]').click();
    cy.get('[data-testid="message-to-section"').select('docket');
    cy.get('[data-testid="message-to-user-id"]').select(DOCKET_CLERK_ID);
    cy.get('[data-testid="message-subject"]').type(`Complete ${i + 1}`);
    cy.get('[data-testid="message-body"]').type('Message');
    cy.get('[data-testid="modal-confirm"]').click();
    cy.get('[data-testid="success-alert"]').should('exist');
  }

  loginAsDocketClerk();
  cy.get('[data-testid="all-messages-checkbox"]').click();
  cy.get('[data-testid="message-batch-mark-as-complete"]').click();
  cy.get('[data-testid="message-detail-success-alert"]').should('exist');
}
