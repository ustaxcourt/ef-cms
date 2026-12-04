type InitialFilingDocketEntry = {
  docketEntryId?: string;
  documentType?: string;
  eventCode?: string;
};

type GetInitialFilingFileKeyParams = {
  applicationContext: ActionProps['applicationContext'];
  caseDetailDocketEntries?: InitialFilingDocketEntry[];
  documentType?: string;
  formDocketEntries?: InitialFilingDocketEntry[];
};

export function getInitialFilingFileKey(
  params: GetInitialFilingFileKeyParams & { documentType: string },
): string;
export function getInitialFilingFileKey(
  params: GetInitialFilingFileKeyParams,
): string | undefined;
export function getInitialFilingFileKey({
  applicationContext,
  caseDetailDocketEntries = [],
  documentType,
  formDocketEntries = [],
}: GetInitialFilingFileKeyParams): string | undefined {
  if (!documentType) {
    return documentType;
  }

  const initialDocuments = Object.values(
    applicationContext.getConstants().INITIAL_DOCUMENT_TYPES,
  );
  const selectedDocument = initialDocuments.find(
    document =>
      document.fileName === documentType ||
      document.documentType === documentType,
  );
  if (selectedDocument) {
    return selectedDocument.fileName;
  }

  const docketEntries = [...formDocketEntries, ...caseDetailDocketEntries];
  const selectedEntry = docketEntries.find(
    docketEntry => docketEntry.docketEntryId === documentType,
  );
  if (!selectedEntry) {
    return documentType;
  }

  return (
    initialDocuments.find(
      document =>
        document.eventCode === selectedEntry.eventCode ||
        document.documentType === selectedEntry.documentType,
    )?.fileName ?? documentType
  );
}
