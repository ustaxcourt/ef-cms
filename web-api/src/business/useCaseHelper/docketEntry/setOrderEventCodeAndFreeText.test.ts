import {
  GRANT_DENY_MOTION_OPTIONS,
  MOTION_ORDER_RESPONSE_OPTIONS,
  STATUS_REPORT_ORDER_OPTIONS,
} from '@shared/business/entities/EntityConstants';
import { setOrderEventCodeAndFreeText } from './setOrderEventCodeAndFreeText';

type OrderMetadata = Parameters<typeof setOrderEventCodeAndFreeText>[0];

describe('setOrderEventCodeAndFreeText', () => {
  const { jurisdictionOptions, orderTypeOptions } = STATUS_REPORT_ORDER_OPTIONS;

  const getMetadata = (
    overrides: Partial<OrderMetadata> = {},
  ): OrderMetadata => ({
    documentTitle: 'Custom Order Title',
    draftOrderState: {},
    dueDate: '2024-11-05',
    eventCode: 'O',
    initialFreeText: 'Initial free text',
    jurisdiction: '',
    orderType: '',
    strickenFromTrialSessions: false,
    ...overrides,
  });

  it.each([
    {
      expected:
        '. Parties by 11/05/2024 shall file a status report. Case is stricken from the current trial session.',
      orderType: orderTypeOptions.statusReport,
    },
    {
      expected:
        '. Parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session.',
      orderType: orderTypeOptions.stipulatedDecision,
    },
    {
      expected: '. Case is stricken from the current trial session.',
      orderType: '',
    },
  ])(
    'should set the OJR event code and free text when the case is stricken, jurisdiction is retained, and orderType is "$orderType"',
    ({ expected, orderType }) => {
      const documentMetadata = getMetadata({
        jurisdiction: jurisdictionOptions.retained,
        orderType,
        strickenFromTrialSessions: true,
      });

      setOrderEventCodeAndFreeText(documentMetadata);

      expect(documentMetadata).toMatchObject({
        documentType: 'Order that jurisdiction is retained',
        draftOrderState: { freeText: expected },
        eventCode: 'OJR',
        freeText: expected,
      });
    },
  );

  it('should omit the stricken text for an OJR when the case is not stricken', () => {
    const documentMetadata = getMetadata({
      eventCode: 'OJR',
      orderType: orderTypeOptions.statusReport,
    });

    setOrderEventCodeAndFreeText(documentMetadata);

    expect(documentMetadata.freeText).toEqual(
      '. Parties by 11/05/2024 shall file a status report.',
    );
  });

  it.each([
    {
      expected: 'Order parties by 11/05/2024 shall file a status report.',
      overrides: { orderType: orderTypeOptions.statusReport },
    },
    {
      expected:
        'Order parties by 11/05/2024 shall file a status report or proposed stipulated decision. Case is stricken from the current trial session. Case is no longer jurisdiction retained and is restored to the general docket.',
      overrides: {
        jurisdiction: jurisdictionOptions.restored,
        orderType: orderTypeOptions.stipulatedDecision,
        strickenFromTrialSessions: true,
      },
    },
    {
      expected: 'Initial free text',
      overrides: { orderType: MOTION_ORDER_RESPONSE_OPTIONS.orderType },
    },
    {
      expected: 'Custom Order Title',
      overrides: { orderType: GRANT_DENY_MOTION_OPTIONS.orderType },
    },
    { expected: 'Custom Order Title', overrides: {} },
    { expected: 'Custom Order Title', overrides: { eventCode: 'NOT' } },
  ])(
    'should set free text to "$expected" and keep the event code for $overrides',
    ({ expected, overrides }) => {
      const documentMetadata = getMetadata(overrides);
      const { eventCode } = documentMetadata;

      setOrderEventCodeAndFreeText(documentMetadata);

      expect(documentMetadata).toMatchObject({
        draftOrderState: { freeText: expected },
        eventCode,
        freeText: expected,
      });
    },
  );

  it('should set free text when there is no draftOrderState', () => {
    const documentMetadata = getMetadata({ draftOrderState: undefined });

    setOrderEventCodeAndFreeText(documentMetadata);

    expect(documentMetadata.freeText).toEqual('Custom Order Title');
    expect(documentMetadata.draftOrderState).toBeUndefined();
  });

  it('should not set free text when the event code does not allow it', () => {
    const documentMetadata = getMetadata({ eventCode: 'OF' });

    setOrderEventCodeAndFreeText(documentMetadata);

    expect(documentMetadata.freeText).toBeUndefined();
  });
});
