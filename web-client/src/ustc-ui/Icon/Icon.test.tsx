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

  it('should give the focusable span an img role and the icon label, and hide the svg, when tabIndex is provided', () => {
    const container = renderWrappedIcon({
      iconAriaLabel: 'Case is STJ eligible',
      tabIndex: 0,
      title: 'Case is STJ eligible',
    });

    const span = container.querySelector('[data-testid="wrapped-icon"]');
    const svg = span?.querySelector('svg');
    expect(span?.getAttribute('role')).toEqual('img');
    expect(span?.getAttribute('aria-label')).toEqual('Case is STJ eligible');
    expect(svg?.getAttribute('aria-hidden')).toEqual('true');
    expect(svg?.hasAttribute('aria-label')).toBe(false);
  });

  it('should fall back to the title for the span label when tabIndex is provided without aria labels', () => {
    const container = renderWrappedIcon({
      tabIndex: 0,
      title: 'There has not been activity on this case',
    });

    expect(
      container
        .querySelector('[data-testid="wrapped-icon"]')
        ?.getAttribute('aria-label'),
    ).toEqual('There has not been activity on this case');
  });

  it('should keep the label on the svg and add no role to the span when tabIndex is not provided', () => {
    const container = renderWrappedIcon({ iconAriaLabel: 'Sealed' });

    const span = container.querySelector('[data-testid="wrapped-icon"]');
    expect(span?.hasAttribute('role')).toBe(false);
    expect(span?.hasAttribute('aria-label')).toBe(false);
    expect(span?.querySelector('svg')?.getAttribute('aria-label')).toEqual(
      'Sealed',
    );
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
