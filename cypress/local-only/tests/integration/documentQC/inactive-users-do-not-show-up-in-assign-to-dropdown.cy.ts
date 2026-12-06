import {
  ACCOUNT_STATUS,
  AccountStatus,
} from '@shared/business/entities/EntityConstants';
import { loginAsDocketClerk } from '../../../../helpers/authentication/login-as-helpers';
import { v4 } from 'uuid';

type TestDocketClerk = {
  accountStatus: AccountStatus;
  email: string;
  name: string;
  userId: string;
};

describe('Docket clerk assignment options', () => {
  let users: { activeUser: TestDocketClerk; inactiveUser: TestDocketClerk };

  beforeEach(() => {
    const createUser = (accountStatus: AccountStatus): TestDocketClerk => {
      const userId = v4();

      return {
        accountStatus,
        email: `cypress_test_account+${userId}@example.com`,
        name: `Cypress ${accountStatus} Docket Clerk`,
        userId,
      };
    };

    users = {
      activeUser: createUser(ACCOUNT_STATUS.active),
      inactiveUser: createUser(ACCOUNT_STATUS.inactive),
    };

    cy.task('insertTestDocketClerks', {
      users: [users.activeUser, users.inactiveUser],
    });
  });

  afterEach(() => {
    cy.task('deleteTestUsers', {
      userIds: [users.activeUser.userId, users.inactiveUser.userId],
    });
  });

  it('includes active docket clerks and excludes inactive docket clerks', () => {
    loginAsDocketClerk();
    cy.visit('/document-qc/section/inbox');

    cy.get('[data-testid="dropdown-select-assignee"]')
      .find(`option[value="${users.activeUser.userId}"]`)
      .should('exist')
      .and('contain', users.activeUser.name);

    cy.get('[data-testid="dropdown-select-assignee"]')
      .find(`option[value="${users.inactiveUser.userId}"]`)
      .should('not.exist');
  });
});
