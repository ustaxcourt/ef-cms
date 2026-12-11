import {
  ADVANCED_SEARCH_TABS,
  COUNTRY_TYPES,
  DATE_RANGE_SEARCH_OPTIONS,
  DOCKET_NUMBER_SUFFIXES,
  SERVICE_INDICATOR_TYPES,
} from '../../shared/src/business/entities/EntityConstants';
import {
  FORMATS,
  calculateISODate,
  createISODateString,
  formatDateString,
} from '../../shared/src/business/utilities/DateHandler';
import { docketClerkAddsDocketEntryFromOrderOperation } from './journey/docketClerkAddsDocketEntryFromOrder';
import { docketClerkAddsDocketEntryFromOrderOfDismissalOperation } from './journey/docketClerkAddsDocketEntryFromOrderOfDismissal';
import { docketClerkCreatesAnOrderOperation } from './journey/docketClerkCreatesAnOrder';
import { docketClerkSealsCaseOperation } from './journey/docketClerkSealsCase';
import { docketClerkServesDocumentOperation } from './journey/docketClerkServesDocument';
import { docketClerkSignsOrderOperation } from './journey/docketClerkSignsOrder';
import {
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
} from './helpers';

describe('Docket clerk advanced order search', () => {
  let caseDetail;

  const cerebralTest = setupTest();

  const seedData = {
    caseCaption: 'Luksa Lucia, Petitioner',
    contactPrimary: {
      address1: '951 High Crescent',
      city: 'Manaus',
      country: 'Brazil',
      countryType: COUNTRY_TYPES.INTERNATIONAL,
      name: 'Luksa Lucia',
      postalCode: '123456',
      serviceIndicator: SERVICE_INDICATOR_TYPES.SI_PAPER,
    },
    contactSecondary: {},
    docketEntryId: '1f1aa3f7-e2e3-43e6-885d-4ce341588c76',
    docketNumber: '104-20',
    docketNumberSuffix:
      DOCKET_NUMBER_SUFFIXES.DECLARATORY_JUDGEMENTS_FOR_RETIREMENT_PLAN_REVOCATION,
    documentContents:
      'Déjà vu, this is a seed order filed on Apr 13 at 11:01pm ET',
    documentTitle: 'Order of Dismissal and Decision Entered, Judge Buch',
    filingDate: '2020-04-14T03:01:15.215Z',
    signedJudgeName: 'Maurice B. Foley',
  };

  beforeAll(async () => {
    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    caseDetail = await uploadPetition(cerebralTest);

    if (!caseDetail?.docketNumber) {
      throw new Error('The test petition did not return a docket number');
    }
    cerebralTest.docketNumber = caseDetail.docketNumber;

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentTitle: 'Order',
      eventCode: 'O',
      expectedDocumentType: 'Order',
      signedAtFormatted: '01/02/2020',
    });
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOperation(cerebralTest, 0);
    await docketClerkServesDocumentOperation(cerebralTest, 0);

    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentTitle: 'Order of Dismissal',
      eventCode: 'OD',
      expectedDocumentType: 'Order of Dismissal',
    });
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOfDismissalOperation(
      cerebralTest,
      1,
    );

    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentTitle: 'Order of Dismissal',
      eventCode: 'OD',
      expectedDocumentType: 'Order of Dismissal',
    });
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOfDismissalOperation(
      cerebralTest,
      2,
    );
    await docketClerkServesDocumentOperation(cerebralTest, 2);

    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentTitle: 'Order of something',
      eventCode: 'O',
      expectedDocumentType: 'Order',
    });
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOperation(cerebralTest, 3);
    await docketClerkServesDocumentOperation(cerebralTest, 3);
    await docketClerkSealsCaseOperation(cerebralTest);
  }, 600000);

  beforeEach(async () => {
    await cerebralTest.runSequence('gotoAdvancedSearchSequence');
    cerebralTest.setState('advancedSearchTab', ADVANCED_SEARCH_TABS.ORDER);
    await cerebralTest.runSequence('clearAdvancedSearchFormSequence', {
      formType: 'orderSearch',
    });
  });

  afterAll(() => {
    cerebralTest.closeSocket();
    cerebralTest.draftOrders = [];
  });

  it('go to advanced order search tab', async () => {
    await cerebralTest.runSequence('gotoAdvancedSearchSequence');
    cerebralTest.setState('advancedSearchTab', ADVANCED_SEARCH_TABS.ORDER);

    const judges = cerebralTest.getState('legacyAndCurrentJudges');
    expect(judges.length).toBeGreaterThan(0);

    const legacyJudge = judges.find(judge => judge.role === 'legacyJudge');
    expect(legacyJudge).toBeTruthy();

    await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

    expect(cerebralTest.getState('validationErrors')).toEqual({});
  });

  it('should clear search fields when "Clear Search" is clicked', async () => {
    cerebralTest.setState('advancedSearchForm', {
      orderSearch: {
        caseTitleOrPetitioner: caseDetail.caseCaption,
        dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
        docketNumber: caseDetail.docketNumber,
        keyword: 'dismissal',
        startDate: '01/01/2001',
      },
    });

    await cerebralTest.runSequence('clearAdvancedSearchFormSequence', {
      formType: 'orderSearch',
    });

    expect(cerebralTest.getState('advancedSearchForm.orderSearch')).toEqual({
      dateRange: 'allDates',
      keyword: '',
    });
  });

  it('should clear validation errors when advanced search tabs are changed', async () => {
    cerebralTest.setState('advancedSearchForm', {
      orderSearch: {
        dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
        scrollToErrorNotification: true,
        startDate: '01/01/3001',
      },
    });

    await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

    expect(cerebralTest.getState('alertError')).toEqual({
      messages: ['Start date cannot be in the future. Enter a valid date.'],
      scrollToErrorNotification: true,
      title: 'Please correct the following errors on the page:',
    });

    await cerebralTest.runSequence('advancedSearchTabChangeSequence');

    expect(cerebralTest.getState('alertError')).not.toBeDefined();
  });

  describe('should not return results', () => {
    it('when searching by keyword that is not present in any served orders', async () => {
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          keyword: 'osteodontolignikeratic',
          startDate: '01/01/2001',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(cerebralTest.getState('validationErrors')).toEqual({});
      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual([]);
    });

    it('when searching by docket number that is not present in any served orders', async () => {
      const docketNumberNoOrders = '999-99';

      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          docketNumber: docketNumberNoOrders,
          keyword: 'show cause',
          startDate: '01/01/2001',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual([]);
    });

    it('when searching by docket number that is present in a served order but the order does NOT have an attached file', async () => {
      const docketNumberWithOrderWithoutFileAttached = '101-16';

      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          docketNumber: docketNumberWithOrderWithoutFileAttached,
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual([]);
    });

    it('when searching by case title that is not present in any served orders', async () => {
      const caseCaptionNoOrders = 'abcdefghijk';

      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          caseTitleOrPetitioner: caseCaptionNoOrders,
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          keyword: 'dismissal',
          startDate: '01/01/2001',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual([]);
    });

    it('when searching by date range that does not contain any served orders', async () => {
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          endDate: '01/03/2005',
          keyword: 'dismissal',
          startDate: '01/01/2005',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual([]);
    });

    it('when searching by a judge that has not signed any served orders', async () => {
      const invalidJudge = 'Judge Exotic';

      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          judge: invalidJudge,
          keyword: 'dismissal',
          startDate: '01/01/2005',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual([]);
    });
  });

  describe('should return results', () => {
    it('when searching for orders without a keyword', async () => {
      await refreshElasticsearchIndex();

      await cerebralTest.runSequence('clearAdvancedSearchFormSequence', {
        formType: 'orderSearch',
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`)
          .length,
      ).toBeGreaterThanOrEqual(cerebralTest.draftOrders.length);
    });

    it('when searching by keyword that is present in served orders', async () => {
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          keyword: 'dismissal',
          startDate: '01/01/1000',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[2].docketEntryId,
            isCaseSealed: true,
            isDocketEntrySealed: false,
          }),
        ]),
      );
      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[1].docketEntryId,
          }),
        ]),
      );
    });

    it('when searching by docket number that is present in served orders', async () => {
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          docketNumber: caseDetail.docketNumber,
          keyword: 'dismissal',
          startDate: '01/01/1995',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[2].docketEntryId,
          }),
        ]),
      );
      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[1].docketEntryId,
          }),
        ]),
      );
    });

    it('when searching by case title that is present in served orders', async () => {
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          caseTitleOrPetitioner: caseDetail.caseCaption,
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          keyword: 'dismissal',
          startDate: '01/01/1000',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[2].docketEntryId,
          }),
        ]),
      );
      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[1].docketEntryId,
          }),
        ]),
      );
    });

    it('when searching by date range that contains served orders', async () => {
      const endDateISO = createISODateString(); // right now
      const endDate = formatDateString(endDateISO, FORMATS.MMDDYYYY);

      const startDateISO = calculateISODate({
        howMuch: -1,
        units: 'months',
      });
      const startDate = formatDateString(startDateISO, FORMATS.MMDDYYYY);

      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          endDate,
          startDate,
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(cerebralTest.getState('alertError')).not.toBeDefined();
      expect(cerebralTest.getState('validationErrors')).toEqual({});
      await refreshElasticsearchIndex();

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[2].docketEntryId,
          }),
        ]),
      );
      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[1].docketEntryId,
          }),
        ]),
      );
    });

    it('when searching by a judge that has signed served orders', async () => {
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          judge: 'Maurice B. Foley',
          startDate: '01/01/1000',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ docketEntryId: seedData.docketEntryId }),
        ]),
      );
      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId: cerebralTest.draftOrders[1].docketEntryId,
          }),
        ]),
      );
    });
  });

  describe('search results table', () => {
    it('should include the number of pages present in each document', async () => {
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          dateRange: DATE_RANGE_SEARCH_OPTIONS.CUSTOM_DATES,
          keyword: 'Order of Dismissal Entered',
          startDate: '01/01/1000',
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      expect(
        cerebralTest.getState(`searchResults.${ADVANCED_SEARCH_TABS.ORDER}`),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            numberOfPages: 1,
          }),
        ]),
      );
    });
  });
});
