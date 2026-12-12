import { formattedWorkQueue as formattedWorkQueueComputed } from '../../src/presenter/computeds/formattedWorkQueue';
import { refreshElasticsearchIndex } from '../helpers';
import { runCompute } from '@web-client/presenter/test.cerebral';
import { withAppContextDecorator } from '../../src/withAppContext';

export const docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation =
  async (cerebralTest, { box, queue }): Promise<void> => {
    const formattedWorkQueue = withAppContextDecorator(
      formattedWorkQueueComputed,
    );

    await refreshElasticsearchIndex();
    await cerebralTest.runSequence('gotoWorkQueueSequence');
    await cerebralTest.runSequence('chooseWorkQueueSequence', {
      box,
      queue,
    });

    const sectionDocumentQCInbox = runCompute(formattedWorkQueue, {
      state: cerebralTest.getState(),
    });

    const foundWorkItem = sectionDocumentQCInbox.find(
      workItem => workItem.docketEntryId === cerebralTest.docketEntryId,
    );

    expect(foundWorkItem).toMatchObject({
      consolidatedIconTooltipText: 'Consolidated case',
      inConsolidatedGroup: true,
      inLeadCase: false,
    });
  };

export const docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSection = (
  cerebralTest,
  options,
) =>
  it('docket clerk verifies consolidated case indicator Section Document QC inbox', async () => {
    await docketClerkVerifiesConsolidatedCaseIndicatorDocumentQCSectionOperation(
      cerebralTest,
      options,
    );
  });
