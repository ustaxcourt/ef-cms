import { applicationContextForClient as applicationContext } from '@web-client/test/createClientTestApplicationContext';
import { getInitialFilingFileKey } from './getInitialFilingFileKey';

describe('getInitialFilingFileKey', () => {
  const { INITIAL_DOCUMENT_TYPES } = applicationContext.getConstants();

  it('should return undefined if no document type is provided', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      documentType: undefined,
    });

    expect(fileKey).toBeUndefined();
  });

  it('should keep an initial filing file key', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      documentType: 'petitionFile',
    });

    expect(fileKey).toBe('petitionFile');
  });

  it('should map a form docket entry id to its file key', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      documentType: 'petition-docket-entry-id',
      formDocketEntries: [
        {
          docketEntryId: 'petition-docket-entry-id',
          eventCode: INITIAL_DOCUMENT_TYPES.petition.eventCode,
        },
      ],
    });

    expect(fileKey).toBe('petitionFile');
  });

  it('should map a caseDetail docket entry id to its file key when not in formDocketEntries', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      caseDetailDocketEntries: [
        {
          docketEntryId: 'stin-docket-entry-id',
          eventCode: INITIAL_DOCUMENT_TYPES.stin.eventCode,
        },
      ],
      documentType: 'stin-docket-entry-id',
      formDocketEntries: [],
    });

    expect(fileKey).toBe('stinFile');
  });

  it('should keep the docket entry id if its docket entry is not an initial filing document', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      documentType: 'other-docket-entry-id',
      formDocketEntries: [
        {
          docketEntryId: 'other-docket-entry-id',
          documentType: 'Other Document Type',
          eventCode: 'OTHER',
        },
      ],
    });

    expect(fileKey).toBe('other-docket-entry-id');
  });

  it('should map an initial filing document type to its file key when the document is not on the case', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      caseDetailDocketEntries: [],
      documentType: INITIAL_DOCUMENT_TYPES.stin.documentType,
      formDocketEntries: [],
    });

    expect(fileKey).toBe('stinFile');
  });

  it('should map the attachment to petition document type to its file key', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      documentType: INITIAL_DOCUMENT_TYPES.attachmentToPetition.documentType,
    });

    expect(fileKey).toBe('attachmentToPetitionFile');
  });

  it('should keep an existing attachment to petition docket entry id as its file key', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      caseDetailDocketEntries: [
        {
          docketEntryId: 'atp-docket-entry-id',
          eventCode: INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode,
        },
      ],
      documentType: 'atp-docket-entry-id',
      formDocketEntries: [],
    });

    expect(fileKey).toBe('atp-docket-entry-id');
  });

  it('should keep a document type that is not an initial filing document', () => {
    const fileKey = getInitialFilingFileKey({
      applicationContext,
      documentType: 'petition',
    });

    expect(fileKey).toBe('petition');
  });
});
