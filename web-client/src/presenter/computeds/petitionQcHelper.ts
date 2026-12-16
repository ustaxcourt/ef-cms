import { ClientApplicationContext } from '@web-client/applicationContext';
import { Get } from 'cerebral';
import { state } from '@web-client/presenter/app.cerebral';

export const petitionQcHelper = (
  get: Get,
  applicationContext: ClientApplicationContext,
): any => {
  const {
    INITIAL_DOCUMENT_TYPES,
    INITIAL_DOCUMENT_TYPES_FILE_MAP,
    INITIAL_DOCUMENT_TYPES_MAP,
  } = applicationContext.getConstants();
  const form = get(state.form);
  const { isPaper } = form;
  const documents = get(state.caseDetail.docketEntries);
  const ATP_EVENT_CODE = INITIAL_DOCUMENT_TYPES.attachmentToPetition.eventCode;

  const hasCDS = !!documents.find(
    doc =>
      doc.eventCode === INITIAL_DOCUMENT_TYPES.corporateDisclosure.eventCode,
  );

  const documentSelectedForPreview = get(
    state.currentViewMetadata.documentSelectedForPreview,
  );

  const isPetitionFile =
    documentSelectedForPreview === INITIAL_DOCUMENT_TYPES_FILE_MAP.petition ||
    documents.some(
      doc =>
        doc.docketEntryId === documentSelectedForPreview &&
        doc.eventCode === INITIAL_DOCUMENT_TYPES.petition.eventCode,
    );

  const hasDocumentSelectedForPreviewKey =
    typeof documentSelectedForPreview === 'string' &&
    Object.prototype.hasOwnProperty.call(
      INITIAL_DOCUMENT_TYPES_MAP,
      documentSelectedForPreview,
    );

  const formKey = hasDocumentSelectedForPreviewKey
    ? documentSelectedForPreview
    : Object.values(INITIAL_DOCUMENT_TYPES).find(
        d => d.documentType === documentSelectedForPreview,
      )?.fileName;
  const documentTypeForTab =
    (documentSelectedForPreview != null
      ? INITIAL_DOCUMENT_TYPES_MAP[documentSelectedForPreview]
      : undefined) ?? documentSelectedForPreview;
  const selectedTabHasAttachment =
    (!!formKey && !!form[formKey]) ||
    !!documents.find(e => e.docketEntryId === documentSelectedForPreview) ||
    (!!documentTypeForTab &&
      !!documents.find(doc => doc.documentType === documentTypeForTab));

  let documentTabsToDisplay = Object.values(INITIAL_DOCUMENT_TYPES).map(
    docToDisplayMetaData => {
      return {
        ...docToDisplayMetaData,
        documentId: documents.find(
          doc => doc.eventCode === docToDisplayMetaData.eventCode,
        )?.docketEntryId,
      };
    },
  );

  const atpDocketTabsForDisplay = documents
    .filter(doc => doc.eventCode === ATP_EVENT_CODE)
    .map(doc => {
      return {
        ...INITIAL_DOCUMENT_TYPES.attachmentToPetition,
        documentId: doc.docketEntryId,
      };
    });

  documentTabsToDisplay.sort((a, b) => a.sort - b.sort);

  if (atpDocketTabsForDisplay.length) {
    const firstTwoTabs = documentTabsToDisplay.slice(0, 2);
    const remainingTabs = documentTabsToDisplay.slice(3);
    documentTabsToDisplay = [
      ...firstTwoTabs,
      ...atpDocketTabsForDisplay,
      ...remainingTabs,
    ];
  }

  if (!isPaper) {
    documentTabsToDisplay = documentTabsToDisplay.filter(tab => {
      if (tab.tabTitle === 'ATP' && !atpDocketTabsForDisplay.length) {
        return false;
      }
      if (tab.tabTitle === 'CDS') {
        // Do not display CDS tab if it wasn't filed electronically
        return hasCDS;
      } else {
        // Do not display APW and RQT tabs for electronic filing
        return tab.tabTitle !== 'APW' && tab.tabTitle !== 'RQT';
      }
    });
  }
  return {
    documentTabsToDisplay,
    isPetitionFile,
    scanOnly: false,
    selectedTabHasAttachment,
    showRemovePdfButton: isPaper,
  };
};
