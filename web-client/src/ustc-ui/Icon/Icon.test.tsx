import { WrappedIcon } from './Icon';
import { faFlag } from '@fortawesome/free-solid-svg-icons';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';

const renderWrappedIcon = (
  props: Partial<React.ComponentProps<typeof WrappedIcon>>,
): HTMLElement => {
  const container = window.document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <WrappedIcon icon={faFlag} spanDataTestId="wrapped-icon" {...props} />,
  );
  return container;
};

describe('WrappedIcon', () => {
  it('should set tabindex and aria-label on the span when tabIndex and spanAriaLabel are provided', () => {
    const container = renderWrappedIcon({
      spanAriaLabel: 'Sealed',
      tabIndex: 0,
    });

    const span = container.querySelector('[data-testid="wrapped-icon"]');
    expect(span?.getAttribute('tabindex')).toEqual('0');
    expect(span?.getAttribute('aria-label')).toEqual('Sealed');
  });

  it('should not set tabindex on the span when tabIndex is not provided', () => {
    const container = renderWrappedIcon({});

    expect(
      container
        .querySelector('[data-testid="wrapped-icon"]')
        ?.hasAttribute('tabindex'),
    ).toBe(false);
  });
});
