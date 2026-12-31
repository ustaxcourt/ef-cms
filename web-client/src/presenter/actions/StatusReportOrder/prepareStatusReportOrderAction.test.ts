import { FORMATS } from '@shared/business/utilities/DateHandler';
import {
  CASE_STATUS_TYPES,
  SESSION_TYPES,
  STATUS_REPORT_ORDER_OPTIONS,
} from '@shared/business/entities/EntityConstants';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { prepareStatusReportOrderAction } from './prepareStatusReportOrderAction';
import { presenter } from '@web-client/presenter/presenter-mock';
import { runAction } from '@web-client/presenter/test.cerebral';

describe('prepareStatusReportOrderAction,', () => {
  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
  });

  const trialLocation = 'Richmond, Virginia';

  const statusReportFilingDate = '2024-07-04';
  const dueDate = '2024-08-04';
  const trialDate = '2024-09-04';
  const statusReportFilingDateFormatted = applicationContext
    .getUtilities()
    .formatDateString(statusReportFilingDate, FORMATS.MONTH_DAY_YEAR);
  const dueDateFormatted = applicationContext
    .getUtilities()
    .formatDateString(dueDate, FORMATS.MONTH_DAY_YEAR);
  const trialDateFormatted = applicationContext
    .getUtilities()
    .formatDateString(trialDate, FORMATS.MONTH_DAY_YEAR);
  const statusReportIndex = 4;
  const expectedFiledLine = `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. ${statusReportIndex}). For cause, it is</p>`;

  it('prepare status report with no options selected', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {},
        form: {
          additionalOrderTextArray: undefined,
          docketEntryDescription: 'Order',
          dueDate: undefined,
          jurisdiction: undefined,
          orderType: undefined,
          strickenFromTrialSessions: undefined,
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.documentTitle).toEqual('Order');
    expect(result.state.form.eventCode).toEqual('O');
    expect(result.state.form.richText).toEqual(expectedFiledLine);
    expect(result.state.form.additionalOrderTextArray).toEqual(['']);
  });

  it('prepare status report with all options selected', async () => {
    const additionalOrderTextArray = ['Test Additional Order Text'];
    const jurisdiction =
      STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.retained;
    const orderType = STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport;
    const strickenFromTrialSessions = true;
    const expectedFullText = `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. 4). For cause, it is</p><p class="indent-paragraph">ORDERED that the parties shall file a further status report by ${dueDateFormatted}. It is further</p><p class="indent-paragraph">ORDERED that this case is stricken from the trial session. It is further</p><p class="indent-paragraph">ORDERED that jurisdiction is retained by the undersigned. It is further</p><p class="indent-paragraph">ORDERED that Test Additional Order Text.</p>`;

    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {},
        form: {
          additionalOrderTextArray,
          dueDate,
          jurisdiction,
          orderType,
          strickenFromTrialSessions,
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.richText).toEqual(expectedFullText);
  });

  it('appends stricken-from-trial clause referencing the trial date and location on a lead consolidated case with all cases', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: { presenter },
      state: {
        caseDetail: {
          docketNumber: '123-45',
          leadDocketNumber: '123-45',
        },
        form: {
          additionalOrderTextArray: [],
          dueDate,
          strickenFromTrialSessions: true,
          issueOrder:
            STATUS_REPORT_ORDER_OPTIONS.issueOrderOptions.allCasesInGroup,
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.richText).toContain(
      'ORDERED that these cases are stricken from the trial session',
    );
  });

  it('chains multiple additional order text clauses with It is further', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {},
        form: {
          additionalOrderTextArray: ['First clause', 'Second clause'],
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.richText).toContain(
      '<p class="indent-paragraph">ORDERED that First clause. It is further</p><p class="indent-paragraph">ORDERED that Second clause.</p>',
    );
  });

  it('does not append a second period when a clause already ends with punctuation', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {},
        form: {
          additionalOrderTextArray: ['Parties shall file by Monday.'],
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.richText).toContain(
      'ORDERED that Parties shall file by Monday.',
    );
    expect(result.state.form.richText).not.toContain('Monday..');
  });

  it.each([
    [
      STATUS_REPORT_ORDER_OPTIONS.issueOrderOptions.allCasesInGroup,
      `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (lead case doc. no. ${statusReportIndex}). For cause, it is</p>`,
    ],
    [
      STATUS_REPORT_ORDER_OPTIONS.issueOrderOptions.justThisCase,
      `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. 4). For cause, it is</p>`,
    ],
  ])(
    'should have correct output for lead case with issue order %s',
    async (input, output) => {
      const result = await runAction(prepareStatusReportOrderAction, {
        modules: {
          presenter,
        },
        state: {
          caseDetail: {
            docketNumber: '101-01',
            leadDocketNumber: '101-01',
          },
          form: {
            issueOrder: input,
          },
          statusReportOrder: {
            statusReportFilingDate,
            statusReportIndex,
          },
          trialSession: {
            sessionType: 'abc',
          },
        },
      });

      expect(result.state.form.richText).toBe(output);
    },
  );

  it.each([
    [
      STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.retained,
      `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. 4). For cause, it is</p><p class="indent-paragraph">ORDERED that jurisdiction is retained by the undersigned.</p>`,
    ],
    [
      STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.restored,
      `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. 4). For cause, it is</p><p class="indent-paragraph">ORDERED that this case is restored to the general docket.</p>`,
    ],
  ])(
    'should have correct output for jurisdiction %s',
    async (input, output) => {
      const result = await runAction(prepareStatusReportOrderAction, {
        modules: {
          presenter,
        },
        state: {
          caseDetail: {},
          form: {
            jurisdiction: input,
          },
          statusReportOrder: {
            statusReportFilingDate,
            statusReportIndex,
          },
          trialSession: {
            sessionType: 'abc',
          },
        },
      });

      expect(result.state.form.richText).toBe(output);
    },
  );

  it('should show the right restored', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          docketNumber: '101-01',
          leadDocketNumber: '101-01',
        },
        form: {
          jurisdiction:
            STATUS_REPORT_ORDER_OPTIONS.jurisdictionOptions.restored,
          issueOrder:
            STATUS_REPORT_ORDER_OPTIONS.issueOrderOptions.allCasesInGroup,
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.richText).toContain(
      'ORDERED that these cases are restored to the general docket.',
    );
  });

  it.each([
    [
      STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.statusReport,
      `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. 4). For cause, it is</p><p class="indent-paragraph">ORDERED that the parties shall file a further status report by ${dueDateFormatted}.</p>`,
    ],
    [
      STATUS_REPORT_ORDER_OPTIONS.orderTypeOptions.stipulatedDecision,
      `<p class="indent-paragraph">On ${statusReportFilingDateFormatted}, a status report was filed (doc. no. 4). For cause, it is</p><p class="indent-paragraph">ORDERED that the parties shall file a status report or proposed stipulated decision by ${dueDateFormatted}.</p>`,
    ],
  ])('should have correct output for order type %s', async (input, output) => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {},
        form: {
          dueDate,
          orderType: input,
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.richText).toBe(output);
  });
  it('should list the time and place of the trial if it is calendared and not a motion/hearing', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          status: CASE_STATUS_TYPES.calendared,
          trialLocation,
          trialDate,
        },
        form: {
          docketEntryDescription: 'Order',
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });
    expect(result.state.form.richText).toContain(
      `This case is set for trial at the session of the Court commencing on ${trialDateFormatted}, in ${trialLocation}.`,
    );
  });

  it('should list the time and place of the trial if it is calendared and not a motion/hearing on a lead consolidated case with all cases', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          leadDocketNumber: '123-45',
          docketNumber: '123-45',
          status: CASE_STATUS_TYPES.calendared,
          trialLocation,
          trialDate,
        },
        form: {
          docketEntryDescription: 'Order',
          issueOrder:
            STATUS_REPORT_ORDER_OPTIONS.issueOrderOptions.allCasesInGroup,
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });
    expect(result.state.form.richText).toContain(
      `These consolidated cases are set for trial at the session of the Court commencing on ${trialDateFormatted}, in ${trialLocation}.`,
    );
  });
  it('should not list the time and place of the trial if it is calendared and a motion/hearing', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {
          status: CASE_STATUS_TYPES.calendared,
        },
        form: {
          docketEntryDescription: 'Order',
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: SESSION_TYPES.motionHearing,
        },
      },
    });
    expect(result.state.form.richText).toEqual(expectedFiledLine);
  });
  it('normalizes additionalOrderTextArray by removing whitespace-only entries', async () => {
    const result = await runAction(prepareStatusReportOrderAction, {
      modules: {
        presenter,
      },
      state: {
        caseDetail: {},
        form: {
          additionalOrderTextArray: ['  ', '', 'Parties shall comply.'],
          docketEntryDescription: 'Order',
        },
        statusReportOrder: {
          statusReportFilingDate,
          statusReportIndex,
        },
        trialSession: {
          sessionType: 'abc',
        },
      },
    });

    expect(result.state.form.additionalOrderTextArray).toEqual([
      'Parties shall comply.',
    ]);
    expect(result.state.form.richText).toContain(
      'ORDERED that Parties shall comply.',
    );
  });

  it.each([
    {
      documentToEdit: { docketEntryId: 'draft-order-entry-id' },
      expected: 'draft-order-entry-id',
      scenario: 'editing an existing draft order',
    },
    {
      documentToEdit: undefined,
      expected: undefined,
      scenario: 'creating an order',
    },
  ])(
    'sets docketEntryIdToEdit to $expected when $scenario',
    async ({ documentToEdit, expected }) => {
      const result = await runAction(prepareStatusReportOrderAction, {
        modules: {
          presenter,
        },
        state: {
          caseDetail: {},
          documentToEdit,
          form: {
            docketEntryDescription: 'Order',
          },
          statusReportOrder: {
            statusReportFilingDate,
            statusReportIndex,
          },
          trialSession: {
            sessionType: 'abc',
          },
        },
      });

      expect(result.state.form.docketEntryIdToEdit).toEqual(expected);
    },
  );
});
