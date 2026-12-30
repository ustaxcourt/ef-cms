import { Button } from '@web-client/ustc-ui/Button/Button';
import { ConsolidatedCaseIcon } from '@web-client/ustc-ui/Icon/ConsolidatedCaseIcon';
import { WrappedIcon } from '@web-client/ustc-ui/Icon/Icon';
import { Mobile, NonMobile } from '@web-client/ustc-ui/Responsive/Responsive';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React from 'react';
import classNames from 'classnames';

export const STJ_ELIGIBLE_TEXT = 'Case is STJ eligible';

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

  const stjIconTestId = `case-stj-eligible-icon-${formattedCase.docketNumber}`;
  const stjVisibilityClass = formattedCase.isStjEligible
    ? 'visibility-visible'
    : 'visibility-hidden';

  const stjTooltipIcon = (
    <WrappedIcon
      icon="scale-balanced"
      iconAriaLabel={STJ_ELIGIBLE_TEXT}
      iconClass="tw:text-primary"
      spanClass={stjVisibilityClass}
      spanDataTestId={stjIconTestId}
      title={STJ_ELIGIBLE_TEXT}
    />
  );

  const stjEligibleIcon =
    onStjEligibleIconClick && formattedCase.isStjEligible ? (
      <>
        <NonMobile>{stjTooltipIcon}</NonMobile>
        <Mobile>
          <Button
            link
            overrideMargin
            aria-haspopup="dialog"
            aria-label={STJ_ELIGIBLE_TEXT}
            data-testid={stjIconTestId}
            onClick={onStjEligibleIconClick}
          >
            <FontAwesomeIcon
              aria-hidden
              className="tw:text-primary"
              icon="scale-balanced"
            />
          </Button>
        </Mobile>
      </>
    ) : (
      stjTooltipIcon
    );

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
        spanDataTestId={`case-aged-icon-${formattedCase.docketNumber}`}
        title="There has not been activity on this case for the past 12 months."
      />
      <WrappedIcon
        spanClass={
          formattedCase.isSealed ? 'visibility-visible' : 'visibility-hidden'
        }
        spanDataTestId="case-sealed-icon"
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
        title="Motion to Proceed Remotely Granted"
        icon="laptop"
        iconAriaLabel="Motion to Proceed Remotely Granted"
        iconClass="tw:text-primary"
      />
      {stjEligibleIcon}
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
        />
      </span>
    </div>
  );
}
