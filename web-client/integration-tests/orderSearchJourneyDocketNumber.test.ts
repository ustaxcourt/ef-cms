import {
  ADVANCED_SEARCH_TABS,
  CASE_TYPES_MAP,
  COUNTRY_TYPES,
} from '../../shared/src/business/entities/EntityConstants';
import { docketClerkAddsDocketEntryFromOrderOperation } from './journey/docketClerkAddsDocketEntryFromOrder';
import { docketClerkCreatesAnOrderOperation } from './journey/docketClerkCreatesAnOrder';
import { docketClerkServesDocumentOperation } from './journey/docketClerkServesDocument';
import { docketClerkSignsOrderOperation } from './journey/docketClerkSignsOrder';
import {
  embedWithLegalIpsumText,
  loginAsOperation,
  refreshElasticsearchIndex,
  setupTest,
  uploadPetition,
} from './helpers';
import { performPetitionsClerkServesElectronicCaseToIrs } from './journey/petitionsClerkServesElectronicCaseToIrs';

describe('order search journey for docket number', () => {
  const cerebralTest = setupTest();

  afterAll(() => {
    cerebralTest.closeSocket();
  });

  const updateCurrentCaseType = async (caseType: string): Promise<void> => {
    await cerebralTest.runSequence('gotoEditCaseDetailsSequence', {
      docketNumber: cerebralTest.docketNumber,
    });
    await cerebralTest.runSequence('updateFormValueSequence', {
      key: 'caseType',
      value: caseType,
    });
    await cerebralTest.runSequence('updateCaseDetailsSequence');
  };

  it('creates its own orders and finds each order by docket number', async () => {
    cerebralTest.draftOrders = [];
    cerebralTest.createdCases = [];

    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const firstCase = await uploadPetition(cerebralTest, {
      contactPrimary: {
        address1: '734 Cowley Parkway',
        city: 'Amazing',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'welcome to flavortown',
        phone: '+1 (884) 358-9729',
        postalCode: '77546',
        state: 'AZ',
      },
    });
    if (!firstCase.docketNumberWithSuffix) {
      throw new Error('First petition did not return a docket number');
    }
    cerebralTest.docketNumber = firstCase.docketNumberWithSuffix;
    cerebralTest.createdCases.push(cerebralTest.docketNumber);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentContents: embedWithLegalIpsumText('magic'),
      documentTitle: 'some title',
      eventCode: 'O',
      expectedDocumentType: 'Order',
      signedAtFormatted: '01/02/2020',
    });
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOperation(cerebralTest, 0);
    await docketClerkServesDocumentOperation(cerebralTest, 0);
    await updateCurrentCaseType(CASE_TYPES_MAP.whistleblower);

    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const secondCase = await uploadPetition(cerebralTest, {
      caseType: CASE_TYPES_MAP.whistleblower,
      contactPrimary: {
        address1: '734 Cowley Parkway',
        city: 'Amazing',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'Roslindis Angelino',
        phone: '+1 (884) 358-9729',
        postalCode: '77546',
        state: 'AZ',
      },
    });
    if (!secondCase.docketNumberWithSuffix) {
      throw new Error('Second petition did not return a docket number');
    }
    cerebralTest.docketNumber = secondCase.docketNumberWithSuffix;
    cerebralTest.createdCases.push(cerebralTest.docketNumber);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentContents: embedWithLegalIpsumText('some content'),
      documentTitle: 'some other title',
      eventCode: 'O',
      expectedDocumentType: 'Order',
      signedAtFormatted: '01/02/2020',
    });
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOperation(cerebralTest, 1);
    await docketClerkServesDocumentOperation(cerebralTest, 1);
    await updateCurrentCaseType(CASE_TYPES_MAP.cdp);

    await loginAsOperation(cerebralTest, 'petitioner@example.com');
    const thirdCase = await uploadPetition(cerebralTest, {
      caseType: CASE_TYPES_MAP.whistleblower,
      contactPrimary: {
        address1: '734 Cowley Parkway',
        city: 'Amazing',
        countryType: COUNTRY_TYPES.DOMESTIC,
        name: 'Roslindis Angelino',
        phone: '+1 (884) 358-9729',
        postalCode: '77546',
        state: 'AZ',
      },
    });
    if (!thirdCase.docketNumberWithSuffix) {
      throw new Error('Third petition did not return a docket number');
    }
    cerebralTest.docketNumber = thirdCase.docketNumberWithSuffix;
    cerebralTest.createdCases.push(cerebralTest.docketNumber);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await performPetitionsClerkServesElectronicCaseToIrs(cerebralTest);

    await loginAsOperation(cerebralTest, 'docketclerk@example.com');
    await docketClerkCreatesAnOrderOperation(cerebralTest, {
      documentContents: embedWithLegalIpsumText('magic'),
      documentTitle: 'some other title',
      eventCode: 'O',
      expectedDocumentType: 'Order',
      signedAtFormatted: '01/02/2020',
    });
    await docketClerkSignsOrderOperation(cerebralTest);
    await docketClerkAddsDocketEntryFromOrderOperation(cerebralTest, 2);
    await docketClerkServesDocumentOperation(cerebralTest, 2);
    await updateCurrentCaseType(CASE_TYPES_MAP.cdp);

    await loginAsOperation(cerebralTest, 'petitionsclerk@example.com');
    await refreshElasticsearchIndex();

    const searches = [
      {
        docketNumber: cerebralTest.createdCases[0],
        expectedOrderIndex: 0,
        keyword: `"${cerebralTest.createdCases[0]}"`,
      },
      {
        docketNumber: cerebralTest.createdCases[1],
        expectedOrderIndex: 1,
        keyword: `"${cerebralTest.createdCases[1]}"`,
      },
      {
        docketNumber: cerebralTest.createdCases[2],
        expectedOrderIndex: 2,
        keyword: 'you found the Easter Egg',
      },
    ];
    const searchResultsByDocket: Array<unknown[]> = [];

    for (const search of searches) {
      await cerebralTest.runSequence('gotoAdvancedSearchSequence');
      cerebralTest.setState('advancedSearchTab', ADVANCED_SEARCH_TABS.ORDER);
      cerebralTest.setState('advancedSearchForm', {
        orderSearch: {
          ...(search.expectedOrderIndex === 2
            ? { docketNumber: search.docketNumber }
            : {}),
          keyword: search.keyword,
        },
      });

      await cerebralTest.runSequence('submitOrderAdvancedSearchSequence');

      const searchResults = cerebralTest.getState(
        `searchResults.${ADVANCED_SEARCH_TABS.ORDER}`,
      );
      searchResultsByDocket.push(searchResults);
      expect(searchResults).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            docketEntryId:
              cerebralTest.draftOrders[search.expectedOrderIndex].docketEntryId,
            docketNumberWithSuffix: search.docketNumber,
          }),
        ]),
      );
    }

    expect(searchResultsByDocket[0]).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          docketEntryId: cerebralTest.draftOrders[1].docketEntryId,
          docketNumberWithSuffix: cerebralTest.createdCases[1],
        }),
      ]),
    );
    expect(searchResultsByDocket[1]).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          docketEntryId: cerebralTest.draftOrders[0].docketEntryId,
          docketNumberWithSuffix: cerebralTest.createdCases[0],
        }),
      ]),
    );
  }, 300000);
});
