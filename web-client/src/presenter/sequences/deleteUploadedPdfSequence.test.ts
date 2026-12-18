import { CerebralTest } from 'cerebral/test';
import { PARTY_TYPES } from '@shared/business/entities/EntityConstants';
import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { deleteUploadedPdfSequence } from './deleteUploadedPdfSequence';
import { presenter } from '../presenter-mock';

describe('deleteUploadedPdfSequence', () => {
  let cerebralTest;

  beforeAll(() => {
    presenter.providers.applicationContext = applicationContext;
    presenter.sequences = {
      deleteUploadedPdfSequence,
    };
    cerebralTest = CerebralTest(presenter);
  });

  it('should set orderDesignatingPlaceOfTrial when removing the RQT without a preferred trial city', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();

    cerebralTest.setState('caseDetail', { docketEntries: [] });
    cerebralTest.setState('currentViewMetadata', {
      documentSelectedForPreview:
        INITIAL_DOCUMENT_TYPES.requestForPlaceOfTrial.fileName,
    });
    cerebralTest.setState('form', {
      docketEntries: [],
      orderDesignatingPlaceOfTrial: false,
      requestForPlaceOfTrialFile: { name: 'rqt' },
      requestForPlaceOfTrialFileSize: 2,
    });

    await cerebralTest.runSequence('deleteUploadedPdfSequence');

    expect(
      cerebralTest.getState('form.requestForPlaceOfTrialFile'),
    ).toBeUndefined();
    expect(cerebralTest.getState('form.orderDesignatingPlaceOfTrial')).toBe(
      true,
    );
  });

  it('should set orderForCds when removing the CDS for a corporation party type', async () => {
    const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();

    cerebralTest.setState('caseDetail', { docketEntries: [] });
    cerebralTest.setState('currentViewMetadata', {
      documentSelectedForPreview:
        INITIAL_DOCUMENT_TYPES.corporateDisclosure.fileName,
    });
    cerebralTest.setState('form', {
      corporateDisclosureFile: { name: 'cds' },
      corporateDisclosureFileSize: 2,
      docketEntries: [],
      orderForCds: false,
      partyType: PARTY_TYPES.corporation,
    });

    await cerebralTest.runSequence('deleteUploadedPdfSequence');

    expect(
      cerebralTest.getState('form.corporateDisclosureFile'),
    ).toBeUndefined();
    expect(cerebralTest.getState('form.orderForCds')).toBe(true);
  });
});
