import { ConsolidatedCaseIcon } from '@web-client/ustc-ui/Icon/ConsolidatedCaseIcon';
import { StjEligibleIcon } from '@web-client/ustc-ui/Icon/StjEligibleIcon';
import { WrappedIcon } from '@web-client/ustc-ui/Icon/Icon';
import React from 'react';
import classNames from 'classnames';

export function CaseIcons({
  formattedCase,
  onStjEligibleIconClick,
}: {
  formattedCase: any;
  /** On mobile, pressing the STJ eligible icon calls this when the case is eligible. */
  onStjEligibleIconClick?: () => void;
}): React.ReactElement {
  if (formattedCase.inConsolidatedGroup && !formattedCase.isLeadCase) {
    formattedCase.consolidatedIconTooltipText = 'Consolidated case';
  }

  return (
    <div
      className="multi-filing-type-icon"
      style={{ display: 'flex', flexWrap: 'nowrap', gap: '1rem' }} // USWDS overwrites these styles at certain breakpoints even with !important
    >
      <WrappedIcon
        icon="flag"
        iconClass="aged-case-flag"
        spanClass={
          formattedCase.isAgedCase ? 'visibility-visible' : 'visibility-hidden'
        }
        iconAriaLabel="There has not been activity on this case for the past 12 months."
        spanDataTestId={`case-aged-icon-${formattedCase.docketNumber}`}
        tabIndex={formattedCase.isAgedCase ? 0 : undefined}
        title="There has not been activity on this case for the past 12 months."
      />
      <WrappedIcon
        spanClass={
          formattedCase.isSealed ? 'visibility-visible' : 'visibility-hidden'
        }
        spanDataTestId="case-sealed-icon"
        tabIndex={formattedCase.isSealed ? 0 : undefined}
        title="Sealed"
        icon="lock"
        iconAriaLabel="Sealed"
        iconClass="sealed-case-entry"
      />
      <WrappedIcon
        spanClass={
          formattedCase.remoteTrialGranted
            ? 'visibility-visible'
            : 'visibility-hidden'
        }
        spanDataTestId="laptop"
        tabIndex={formattedCase.remoteTrialGranted ? 0 : undefined}
        title="Motion to Proceed Remotely Granted"
        icon="laptop"
        iconAriaLabel="Motion to Proceed Remotely Granted"
        iconClass="tw:text-primary"
      />
      <StjEligibleIcon
        docketNumber={formattedCase.docketNumber}
        isStjEligible={!!formattedCase.isStjEligible}
        tabIndex={formattedCase.isStjEligible ? 0 : undefined}
        onClick={onStjEligibleIconClick}
      />
      <span
        className={classNames({
          'margin-left-2':
            formattedCase.inConsolidatedGroup && !formattedCase.isLeadCase,
        })}
      >
        <ConsolidatedCaseIcon
          consolidatedIconTooltipText={
            formattedCase.consolidatedIconTooltipText
          }
          inConsolidatedGroup={formattedCase.inConsolidatedGroup}
          showLeadCaseIcon={formattedCase.isLeadCase}
          tabIndex={formattedCase.inConsolidatedGroup ? 0 : undefined}
        />
      </span>
    </div>
  );
}
