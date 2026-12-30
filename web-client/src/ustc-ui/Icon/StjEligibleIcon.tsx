import { Button } from '@web-client/ustc-ui/Button/Button';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Mobile, NonMobile } from '@web-client/ustc-ui/Responsive/Responsive';
import { WrappedIcon } from '@web-client/ustc-ui/Icon/Icon';
import React from 'react';

export const STJ_ELIGIBLE_TEXT = 'Case is STJ eligible';

export const StjEligibleIcon = ({
  docketNumber,
  isStjEligible,
  onClick,
  tabIndex,
}: {
  docketNumber: string;
  isStjEligible: boolean;
  /** On mobile, pressing the icon calls this when the case is eligible. */
  onClick?: () => void;
  tabIndex?: number;
}): React.ReactElement => {
  const testId = `case-stj-eligible-icon-${docketNumber}`;

  const tooltipIcon = (
    <WrappedIcon
      icon="scale-balanced"
      iconAriaLabel={STJ_ELIGIBLE_TEXT}
      iconClass="tw:text-primary"
      spanClass={isStjEligible ? 'visibility-visible' : 'visibility-hidden'}
      spanDataTestId={testId}
      tabIndex={tabIndex}
      title={STJ_ELIGIBLE_TEXT}
    />
  );

  if (!onClick || !isStjEligible) {
    return tooltipIcon;
  }

  return (
    <>
      <NonMobile>{tooltipIcon}</NonMobile>
      <Mobile>
        <Button
          link
          overrideMargin
          aria-haspopup="dialog"
          aria-label={STJ_ELIGIBLE_TEXT}
          data-testid={testId}
          onClick={onClick}
        >
          <FontAwesomeIcon
            aria-hidden
            className="tw:text-primary"
            icon="scale-balanced"
          />
        </Button>
      </Mobile>
    </>
  );
};

StjEligibleIcon.displayName = 'StjEligibleIcon';
