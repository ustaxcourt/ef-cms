import { download, generateCsv, mkConfig } from 'export-to-csv';
import { BlockedFormattedCase } from '@web-client/presenter/computeds/blockedCasesReportHelper';

export const exportTrialLocationBlockedCasesToCsvAction = ({
  props,
}: ActionProps<{
  blockedCases: BlockedFormattedCase[];
  fileName: string;
}>): void => {
  const casesForCsv = props.blockedCases.map(c => ({
    ...c,
    blockedReason: [c.blockedReason, c.automaticBlockedReason]
      .filter(Boolean)
      .join(' '),
    stjEligibility: c.isStjEligible ? 'Eligible' : 'Not Eligible',
  }));

  const csvConfig = mkConfig({
    columnHeaders: [
      {
        displayLabel: 'Docket No.',
        key: 'docketNumberWithSuffix',
      },
      {
        displayLabel: 'Date Blocked',
        key: 'blockedDateEarliest',
      },
      {
        displayLabel: 'Case Title',
        key: 'caseTitle',
      },
      {
        displayLabel: 'Case Status',
        key: 'status',
      },
      {
        displayLabel: 'Reason',
        key: 'blockedReason',
      },
      {
        displayLabel: 'STJ Eligibility',
        key: 'stjEligibility',
      },
    ],
    filename: props.fileName,
    useKeysAsHeaders: false,
  });

  const csv = generateCsv(csvConfig)(casesForCsv);

  download(csvConfig)(csv);
};
