import { createPaperPetition } from '../../../support/pages/create-paper-petition';
import {
  getCaseInfoTab,
  getCaseTitleContaining,
  getCaseTitleTextArea,
  getHasIrsNoticeYesRadioButton,
  getIrsNoticeTab,
  getReviewPetitionButton,
  getSaveForLaterButton,
} from '../../../support/pages/petition-qc';

describe('change the case caption via the petition qc page', () => {
  it('updates the case title header', () => {
    createPaperPetition().then(({ docketNumber }) => {
      cy.visit(`/case-detail/${docketNumber}/petition-qc`);
      getCaseInfoTab().click();
      getCaseTitleTextArea().clear().type('hello world');
      getIrsNoticeTab().click();
      getHasIrsNoticeYesRadioButton().click();
      getReviewPetitionButton().click();
      getSaveForLaterButton().click();
      cy.visit(`/case-detail/${docketNumber}`);
      getCaseTitleContaining(
        'hello world v. Commissioner of Internal Revenue, Respondent',
      ).should('exist');
    });
  });
});
