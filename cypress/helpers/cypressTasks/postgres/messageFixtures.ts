import { Case } from '@shared/business/entities/cases/Case';
import { Message, RawMessage } from '@shared/business/entities/Message';
import { getUniqueId } from '@shared/sharedAppContext';
import { toKyselyNewMessage } from '@web-api/persistence/postgres/messages/mapper';
import { getCypressPostgresDb } from './getCypressPostgresDb';
import { createCypressTestCaseGroup } from './testCaseFixtures';
import { calculateISODate } from '@shared/business/utilities/DateHandler';

type MessageUser = {
  name: string;
  section: string | null;
  userId: string;
};

const createSortingMessages = ({
  caseInfo,
  docketNumber,
  docketClerk,
  isCompleted,
  sender,
  subjectPrefix,
  timestampBase,
}: {
  caseInfo: {
    caption: string;
    docketNumberSuffix: string | null;
    status: string;
  };
  docketNumber: string;
  docketClerk: MessageUser;
  isCompleted: boolean;
  sender: MessageUser;
  subjectPrefix: string;
  timestampBase: string;
}): RawMessage[] => {
  if (!sender.section || !docketClerk.section) {
    throw new Error('Message sorting fixture users must have a section');
  }

  const docketNumberWithSuffix = Case.getDocketNumberWithSuffix({
    docketNumber,
    docketNumberSuffix: caseInfo.docketNumberSuffix ?? undefined,
  });
  const caseTitle = Case.getCaseTitle(caseInfo.caption);

  return [1, 2, 3].map(index => {
    const messageId = getUniqueId();
    return new Message({
      attachments: [],
      caseStatus: caseInfo.status,
      caseTitle,
      completedAt: isCompleted
        ? calculateISODate({
            dateString: timestampBase,
            howMuch: 60 + index,
            units: 'minutes',
          })
        : undefined,
      completedBy: isCompleted ? docketClerk.name : undefined,
      completedBySection: isCompleted ? docketClerk.section : undefined,
      completedByUserId: isCompleted ? docketClerk.userId : undefined,
      completedMessage: null,
      createdAt: calculateISODate({
        dateString: timestampBase,
        howMuch: index,
        units: 'minutes',
      }),
      docketNumber,
      docketNumberWithSuffix,
      from: sender.name,
      fromSection: sender.section,
      fromUserId: sender.userId,
      isCompleted,
      isRead: false,
      isRepliedTo: isCompleted,
      message: 'Cypress sorting fixture',
      messageId,
      parentMessageId: messageId,
      subject: `${subjectPrefix} ${index}`,
      to: docketClerk.name,
      toSection: docketClerk.section,
      toUserId: docketClerk.userId,
    })
      .validate()
      .toRawObject();
  });
};

export const createCypressTestMessageSortingFixture = async (): Promise<{
  docketNumber: string;
}> => {
  const { leadDocketNumber: docketNumber } = await createCypressTestCaseGroup({
    includeApwDocument: false,
    numberOfMemberCases: 0,
  });

  const dbConnection = await getCypressPostgresDb();

  try {
    await dbConnection.transaction().execute(async transaction => {
      const caseInfo = await transaction
        .selectFrom('dwCase')
        .select(['caption', 'docketNumberSuffix', 'status'])
        .where('docketNumber', '=', docketNumber)
        .executeTakeFirst();

      if (!caseInfo) {
        throw new Error(`Unable to find test case ${docketNumber}`);
      }

      const petitionsClerk = await transaction
        .selectFrom('dwUser')
        .select(['name', 'section', 'userId'])
        .where('email', '=', 'petitionsclerk@example.com')
        .executeTakeFirst();
      const petitionsClerk1 = await transaction
        .selectFrom('dwUser')
        .select(['name', 'section', 'userId'])
        .where('email', '=', 'petitionsclerk1@example.com')
        .executeTakeFirst();
      const docketClerk = await transaction
        .selectFrom('dwUser')
        .select(['name', 'section', 'userId'])
        .where('email', '=', 'docketclerk@example.com')
        .executeTakeFirst();

      if (!petitionsClerk || !petitionsClerk1 || !docketClerk) {
        throw new Error('Unable to find message sorting fixture users');
      }

      const timestampBase = calculateISODate({ howMuch: -1 });
      const messages = [
        ...createSortingMessages({
          caseInfo,
          docketClerk,
          docketNumber,
          isCompleted: false,
          sender: petitionsClerk,
          subjectPrefix: 'Subject Line',
          timestampBase,
        }),
        ...createSortingMessages({
          caseInfo,
          docketClerk,
          docketNumber,
          isCompleted: true,
          sender: petitionsClerk1,
          subjectPrefix: 'Complete',
          timestampBase,
        }),
      ];

      await transaction
        .insertInto('dwMessage')
        .values(messages.map(toKyselyNewMessage))
        .execute();
    });

    return { docketNumber };
  } finally {
    await dbConnection.destroy();
  }
};
