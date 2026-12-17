import { ConsolidatedCaseIcon } from './ConsolidatedCaseIcon';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';

const renderConsolidatedCaseIcon = (
  props: Partial<React.ComponentProps<typeof ConsolidatedCaseIcon>>,
): HTMLElement => {
  const container = window.document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <ConsolidatedCaseIcon
      inConsolidatedGroup
      consolidatedIconTooltipText="Consolidated case"
      showLeadCaseIcon={false}
      {...props}
    />,
  );
  return container;
};

describe('ConsolidatedCaseIcon', () => {
  it('should set tabindex on the icon when tabIndex is provided', () => {
    const container = renderConsolidatedCaseIcon({ tabIndex: 0 });

    expect(
      container
        .querySelector('[title="Consolidated case"]')
        ?.getAttribute('tabindex'),
    ).toEqual('0');
  });

  it('should not set tabindex on the icon when tabIndex is not provided', () => {
    const container = renderConsolidatedCaseIcon({});

    expect(
      container
        .querySelector('[title="Consolidated case"]')
        ?.hasAttribute('tabindex'),
    ).toBe(false);
  });

  it('should not render the icon when the case is not in a consolidated group', () => {
    const container = renderConsolidatedCaseIcon({
      inConsolidatedGroup: false,
      tabIndex: 0,
    });

    expect(container.innerHTML).toEqual('');
  });
});
