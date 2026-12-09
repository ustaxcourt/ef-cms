import { formattedCaseDetail } from '@web-client/presenter/computeds/formattedCaseDetail';
import { Button } from '../../../ustc-ui/Button/Button';
import { connect } from '@web-client/presenter/shared.cerebral';
import { props } from 'cerebral';
import React from 'react';
import { caseInformationHelper } from '@web-client/presenter/computeds/caseInformationHelper';

type CaseDetailsProps = {
  caseDetail: ReturnType<typeof formattedCaseDetail>;
  caseInformationHelper: ReturnType<typeof caseInformationHelper>;
  openCleanModalSequence: Function;
};

export const CaseDetails: React.FC<CaseDetailsProps> = connect(
  {
    caseDetail: props`caseDetail`,
    caseInformationHelper: props`caseInformationHelper`,
    openCleanModalSequence: props`openCleanModalSequence`,
  },
  function CaseDetails({
    caseDetail,
    caseInformationHelper,
    openCleanModalSequence,
  }: {
    caseDetail: {
      caseType: string;
      procedureType: string;
      irsNoticeDateFormatted: string;
      filingFee: string;
      formattedPreferredTrialCity: string;
      isStjEligible: boolean;
    };
    caseInformationHelper: {
      showSealCaseButton: boolean;
      showUnsealCaseButton: boolean;
    };
    openCleanModalSequence: (args: { showModal: string }) => void;
  }) {
    return (
      <>
        <div className="grid-row">
          <div className="grid-col-6">
            <p className="label">Notice/case type</p>
            <p>{caseDetail.caseType}</p>
          </div>
          <div className="grid-col-6">
            <p className="label">Case procedure</p>
            <p>{caseDetail.procedureType} Tax Case</p>
          </div>
        </div>
        <div className="grid-row">
          <div className="grid-col-6">
            <p className="label">IRS notice date</p>
            <p className="irs-notice-date">
              {caseDetail.irsNoticeDateFormatted}
            </p>
          </div>
          <div className="grid-col-6">
            <p className="label">Filing fee</p>
            <p
              className="pay-gov-id-display margin-bottom-0"
              data-testid="filing-fee"
            >
              {caseDetail.filingFee}
            </p>
          </div>
        </div>
        <div className="grid-row">
          <div className="grid-col-6">
            <p className="label">Requested place of trial</p>
            <p className="margin-bottom-0">
              {caseDetail.formattedPreferredTrialCity}
            </p>
          </div>
          <div className="grid-col-6">
            <p className="label">STJ Eligibility</p>
            <p className="margin-bottom-0">
              {caseDetail.isStjEligible ? 'Eligible' : 'Not Eligible'}
            </p>
          </div>
        </div>
        {caseInformationHelper.showSealCaseButton && (
          <div className="grid-col-6">
            <Button
              link
              className="red-warning"
              data-testid="seal-case-button"
              icon="lock"
              onClick={() => {
                openCleanModalSequence({
                  showModal: 'SealCaseModal',
                });
              }}
            >
              Seal Case
            </Button>
          </div>
        )}

        {caseInformationHelper.showUnsealCaseButton && (
          <div className="grid-col-6">
            <Button
              link
              className="red-warning"
              data-testid="unseal-case-button"
              icon="unlock"
              onClick={() => {
                openCleanModalSequence({
                  showModal: 'UnsealCaseModal',
                });
              }}
            >
              Unseal Case
            </Button>
          </div>
        )}
      </>
    );
  },
);

CaseDetails.displayName = 'CaseDetails';
