import {
  AccountStatus,
  DOCKET_SECTION,
  ROLES,
} from '@shared/business/entities/EntityConstants';
import { getCypressPostgresDb } from './getCypressPostgresDb';

type TestDocketClerk = {
  accountStatus: AccountStatus;
  email: string;
  name: string;
  userId: string;
};

export const insertTestDocketClerks = async ({
  users,
}: {
  users: TestDocketClerk[];
}): Promise<null> => {
  const dbConnection = await getCypressPostgresDb();

  try {
    await dbConnection
      .insertInto('dwUser')
      .values(
        users.map(user => ({
          ...user,
          role: ROLES.docketClerk,
          section: DOCKET_SECTION,
        })),
      )
      .execute();

    return null;
  } finally {
    await dbConnection.destroy();
  }
};

export const deleteTestUsers = async ({
  userIds,
}: {
  userIds: string[];
}): Promise<null> => {
  if (userIds.length === 0) {
    return null;
  }

  const dbConnection = await getCypressPostgresDb();

  try {
    await dbConnection
      .deleteFrom('dwUser')
      .where('userId', 'in', userIds)
      .execute();

    return null;
  } finally {
    await dbConnection.destroy();
  }
};
