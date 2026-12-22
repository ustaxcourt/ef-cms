import React from 'react';

export type PretrialMemorandumTrialInfo = {
  formattedTrialLocation: string;
  formattedStartDate: string;
  formattedJudgeName: string;
  chambersPhoneNumber: string;
};

export type PretrialMemorandumParams = {
  isStandingSchedulingOrder?: boolean;
  trialInfo: PretrialMemorandumTrialInfo;
};

const ATTORNEY_FIELD_LINE = '_'.repeat(35);

const StandingSchedulingOrderAttorneyFields = ({
  partyLabel,
}: {
  partyLabel: string;
}): React.JSX.Element => (
  <p
    className="margin-top-0"
    style={{
      float: 'left',
      lineHeight: '20px',
      marginRight: '1%',
      width: '49%',
    }}
  >
    {[partyLabel, 'Tel No.', 'Email'].map(label => (
      <React.Fragment key={label}>
        {label}:
        <br />
        {ATTORNEY_FIELD_LINE}
        <br />
      </React.Fragment>
    ))}
  </p>
);

const SectionHeading = ({
  children,
  underlineColon,
}: {
  children: string;
  underlineColon: boolean;
}): React.JSX.Element =>
  underlineColon ? (
    <strong className="text-underline">{children}:</strong>
  ) : (
    <>
      <strong className="text-underline">{children}</strong>:
    </>
  );

export const PretrialMemorandum = ({
  isStandingSchedulingOrder = false,
  trialInfo,
}: PretrialMemorandumParams): React.JSX.Element => {
  const {
    formattedTrialLocation,
    formattedStartDate,
    formattedJudgeName,
    chambersPhoneNumber,
  } = trialInfo;
  return (
    <div>
      <p style={{ marginBottom: '20px', textAlign: 'right' }}>
        {!isStandingSchedulingOrder && 'Trial Calendar: '}
        {formattedTrialLocation}
        <br />
        <span>Date: {formattedStartDate}</span>
      </p>

      <p className="text-center" style={{ marginBottom: '10px' }}>
        <span className="text-bold">PRETRIAL MEMORANDUM FOR </span>
        <span className="text-underline">(Petitioner/Respondent)</span>
        <br />
        (Please type or print legibly. This form may be expanded as necessary.)
      </p>
      <div style={{ marginBottom: '29px' }}>
        <p style={{ float: 'left', width: '60%' }}>
          <span className="text-bold text-underline">NAME OF CASE</span>:
        </p>
        <p style={{ float: 'left', width: '39%' }}>
          <span className="text-bold text-underline">DOCKET NO(S).</span>:
        </p>
        <div className="clear"></div>
      </div>

      <p style={{ marginBottom: '10px' }}>
        <span className="text-bold text-underline">ATTORNEYS</span>:
      </p>
      <div style={{ marginBottom: '23px' }}>
        {isStandingSchedulingOrder ? (
          <>
            <StandingSchedulingOrderAttorneyFields partyLabel="Petitioner" />
            <StandingSchedulingOrderAttorneyFields partyLabel="Respondent" />
          </>
        ) : (
          <>
            <p
              className="margin-top-0"
              style={{ float: 'left', marginRight: '1%', width: '49%' }}
            >
              Petitioner: ___________________________________
              <br />
              Tel No.: _____________________________________
              <br />
              Email: ______________________________________
            </p>
            <p
              className="margin-top-0"
              style={{ float: 'left', marginRight: '1%', width: '49%' }}
            >
              Respondent: __________________________________
              <br />
              Tel No.: _____________________________________
              <br />
              Email: ______________________________________
            </p>
          </>
        )}
        <div className="clear"></div>
      </div>

      <p style={{ marginBottom: '20px' }}>
        <strong className="text-underline">AMOUNTS IN DISPUTE</strong>:
      </p>
      <p className="margin-top-0" style={{ marginBottom: '52px' }}>
        <span className="text-underline text-bold">Year(s)/Period(s)</span>
        <span
          className="text-underline text-bold"
          style={{ marginLeft: '95px' }}
        >
          Deficiencies/Liabilities
        </span>
        <span
          className="text-underline text-bold"
          style={{ marginLeft: '95px' }}
        >
          Additions/Penalties
        </span>
      </p>
      <p>
        <strong className="text-underline">STATUS OF CASE</strong>:
      </p>
      <p style={{ marginBottom: '30px' }}>
        <span>Probable Settlement________</span>
        <span style={{ marginLeft: '30px' }}>Probable Trial________</span>
        <span style={{ marginLeft: '30px' }}>Definite Trial________</span>
      </p>
      <p style={{ marginBottom: '30px' }}>
        <SectionHeading underlineColon={!isStandingSchedulingOrder}>
          CURRENT ESTIMATE OF TRIAL TIME
        </SectionHeading>
        {isStandingSchedulingOrder && ' '}
        __________________________________________hour(s)
      </p>
      <p style={{ marginBottom: '53px' }}>
        <strong className="text-underline">MOTIONS YOU EXPECT TO MAKE</strong>:
        <br />
        (Title and brief description)
      </p>
      <p style={{ marginBottom: '2px' }}>
        <SectionHeading underlineColon={!isStandingSchedulingOrder}>
          STATUS OF STIPULATION OF FACTS
        </SectionHeading>
      </p>

      <p className="margin-top-0" style={{ marginBottom: '45px' }}>
        <input id="completed" type="checkbox"></input>
        <label htmlFor="completed" id="completed-label">
          Completed, will be filed electronically
        </label>
        <input
          id="in-progress"
          style={{ marginLeft: '15px' }}
          type="checkbox"
        ></input>
        <label htmlFor="in-progress" id="in-progress-label">
          In Progress
        </label>
      </p>

      <div style={{ pageBreakAfter: 'always' }}></div>

      <p style={{ marginBottom: '97px' }}>
        <strong className="text-underline">ISSUES</strong>:
      </p>

      <p style={{ marginBottom: '88px' }}>
        <SectionHeading underlineColon={!isStandingSchedulingOrder}>
          WITNESS(ES) YOU EXPECT TO CALL
        </SectionHeading>
        <br />
        (Name and brief summary of expected testimony)
      </p>
      <p style={{ marginBottom: '97px' }}>
        <strong className="text-underline">SUMMARY OF FACTS</strong>:
        <br />
        (Attach separate pages, if necessary, to inform the Court of facts in
        chronological narrative form)
      </p>

      <p style={{ marginBottom: '91px' }}>
        <SectionHeading underlineColon={!isStandingSchedulingOrder}>
          BRIEF SYNOPSIS OF LEGAL AUTHORITIES
        </SectionHeading>
        <br />
        (Attach separate pages, if necessary, to fully discuss your legal
        position)
      </p>

      <p style={{ marginBottom: '91px' }}>
        <strong className="text-underline">EVIDENTIARY PROBLEMS</strong>:
      </p>

      <div style={{ marginBottom: '10px' }}>
        <p style={{ float: 'left', width: '40%' }}>
          <span className="text-bold">Date:</span> _________________________
        </p>
        <p style={{ float: 'left', width: '59%' }}>
          ________________________________________
          <br />
          Petitioner/ Respondent
        </p>
        <div className="clear"></div>
      </div>

      <div className="final-page-footer">
        <p style={{ float: 'left', width: '15%' }}>Trial Judge:</p>

        <p style={{ float: 'left', width: '70%' }}>
          <strong>
            {formattedJudgeName}
            <br />
            United States Tax Court
            <br />
            400 Second Street, N.W.
            <br />
            Washington, D.C. 20217
            <br />
            {chambersPhoneNumber}
          </strong>
        </p>

        <div className="clear"></div>
      </div>
    </div>
  );
};
