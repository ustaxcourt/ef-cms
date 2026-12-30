import { download, generateCsv, mkConfig } from 'export-to-csv';
import { EligibleCase } from '@shared/business/entities/cases/EligibleCase';

export const exportTrialLocationEligibleCasesToCsvAction = ({
  props,
}: ActionProps<{
  eligibleCases: (EligibleCase & { caseTitle: string })[];
  fileName: string;
}>): void => {
  const casesForCsv = props.eligibleCases.map(c => ({
    docketNumberWithSuffix: c.docketNumberWithSuffix,
    caseTitle: c.caseTitle,
    privatePractitioners: c.privatePractitioners?.map(p => p.name).join(' '),
    irsPractitioners: c.irsPractitioners?.map(p => p.name).join(' '),
    caseType: c.caseType,
    stjEligibility: c.isStjEligible ? 'Eligible' : 'Not Eligible',
  }));

  const csvConfig = mkConfig({
    columnHeaders: [
      {
        displayLabel: 'Docket No.',
        key: 'docketNumberWithSuffix',
      },
      {
        displayLabel: 'Case Title',
        key: 'caseTitle',
      },
      {
        displayLabel: 'Petitioner Counsel',
        key: 'privatePractitioners',
      },
      {
        displayLabel: 'Respondent Counsel',
        key: 'irsPractitioners',
      },
      {
        displayLabel: 'Case Type',
        key: 'caseType',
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
