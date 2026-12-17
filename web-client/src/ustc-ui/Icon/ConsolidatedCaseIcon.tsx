import { Icon } from './Icon';
import React from 'react';

export const ConsolidatedCaseIcon = ({
  consolidatedIconTooltipText,
  inConsolidatedGroup,
  showLeadCaseIcon,
  tabIndex,
}: {
  inConsolidatedGroup: boolean;
  consolidatedIconTooltipText: string | undefined;
  showLeadCaseIcon: boolean;
  tabIndex?: number;
}) => {
  return (
    <>
      {inConsolidatedGroup && (
        <span
          className="fa-layers fa-fw"
          tabIndex={tabIndex}
          title={consolidatedIconTooltipText}
        >
          <Icon
            aria-label={consolidatedIconTooltipText}
            className="fa-icon-blue"
            icon="copy"
          />
          {showLeadCaseIcon && (
            <span aria-hidden={true} className="fa-inverse lead-case-icon-text">
              L
            </span>
          )}
        </span>
      )}
    </>
  );
};

ConsolidatedCaseIcon.displayName = 'ConsolidatedCaseIcon';
