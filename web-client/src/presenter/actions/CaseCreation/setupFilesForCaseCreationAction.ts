import { state } from '@web-client/presenter/app.cerebral';

type CaseCreationFileValue = File | File[] | undefined;

export const setupFilesForCaseCreationAction = ({
  applicationContext,
  get,
}: ActionProps): { files: Record<string, CaseCreationFileValue> } => {
  const petitionMetadata = get(state.form);
  const {
    applicationForWaiverOfFilingFeeFile,
    attachmentToPetitionFile,
    corporateDisclosureFile,
    petitionFile,
    primaryDocumentFile,
    requestForPlaceOfTrialFile,
    stinFile,
  } = petitionMetadata;

  const files: Record<string, CaseCreationFileValue> = {
    applicationForWaiverOfFilingFee: applicationForWaiverOfFilingFeeFile,
    attachmentToPetition: attachmentToPetitionFile,
    corporateDisclosure: corporateDisclosureFile,
    petition: petitionFile,
    primary: primaryDocumentFile,
    requestForPlaceOfTrial: requestForPlaceOfTrialFile,
    stin: stinFile,
  };

  const atpEventCode =
    applicationContext.getConstants().INITIAL_DOCUMENT_TYPES
      .attachmentToPetition.eventCode;
  const caseDetailDocketEntries = get(state.caseDetail.docketEntries) || [];
  const formDocketEntries = petitionMetadata.docketEntries || [];
  const atpDocketEntryIds = new Set(
    [...formDocketEntries, ...caseDetailDocketEntries]
      .filter(entry => entry.eventCode === atpEventCode)
      .map(entry => entry.docketEntryId)
      .filter((docketEntryId): docketEntryId is string => !!docketEntryId),
  );

  let hasExistingAtpReplacement = false;
  for (const docketEntryId of atpDocketEntryIds) {
    const replacementFile = petitionMetadata[docketEntryId];
    if (replacementFile) {
      files[docketEntryId] = replacementFile;
      hasExistingAtpReplacement = true;
    }
  }

  // attachmentToPetitionFile is dual-written as a legacy mirror for
  // scanHelper; do not also upload it as a brand-new ATP.
  if (hasExistingAtpReplacement) {
    delete files.attachmentToPetition;
  }

  return { files };
};
