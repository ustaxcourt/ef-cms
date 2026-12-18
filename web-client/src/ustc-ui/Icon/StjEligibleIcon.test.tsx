import { STJ_ELIGIBLE_TEXT, StjEligibleIcon } from './StjEligibleIcon';
import { faScaleBalanced } from '@fortawesome/free-solid-svg-icons';
import { library } from '@fortawesome/fontawesome-svg-core';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';

jest.mock('@web-client/ustc-ui/Responsive/Responsive', () => ({
  Mobile: ({ children }: { children: React.ReactNode }) => (
    <div data-viewport="mobile">{children}</div>
  ),
  NonMobile: ({ children }: { children: React.ReactNode }) => (
    <div data-viewport="desktop">{children}</div>
  ),
}));

let capturedMobileClickHandler: (() => void) | undefined;

jest.mock('@web-client/ustc-ui/Button/Button', () => ({
  Button: ({
    children,
    link: _link,
    onClick,
    overrideMargin: _overrideMargin,
    ...props
  }: {
    children?: React.ReactNode;
    link?: boolean;
    onClick?: () => void;
    overrideMargin?: boolean;
  } & Record<string, unknown>) => {
    capturedMobileClickHandler = onClick;

    return (
      <button type="button" {...props}>
        {children}
      </button>
    );
  },
}));

library.add(faScaleBalanced);

const iconSelector = '[data-testid="case-stj-eligible-icon-101-26"]';

const renderStjEligibleIcon = (
  props: Partial<React.ComponentProps<typeof StjEligibleIcon>>,
): HTMLElement => {
  const container = window.document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <StjEligibleIcon docketNumber="101-26" isStjEligible={false} {...props} />,
  );
  return container;
};

describe('StjEligibleIcon', () => {
  beforeEach(() => {
    capturedMobileClickHandler = undefined;
  });

  it('should render a visible icon with the STJ eligible title when the case is eligible', () => {
    const container = renderStjEligibleIcon({ isStjEligible: true });

    const icon = container.querySelector(iconSelector);
    expect(icon?.classList.contains('visibility-visible')).toBe(true);
    expect(icon?.getAttribute('title')).toEqual(STJ_ELIGIBLE_TEXT);
  });

  it('should set tabindex on the icon when tabIndex is provided', () => {
    const container = renderStjEligibleIcon({
      isStjEligible: true,
      tabIndex: 0,
    });

    expect(
      container.querySelector(iconSelector)?.getAttribute('tabindex'),
    ).toEqual('0');
  });

  it('should announce the focusable icon as an image named "Case is STJ eligible"', () => {
    const container = renderStjEligibleIcon({
      isStjEligible: true,
      tabIndex: 0,
    });

    const icon = container.querySelector(iconSelector);
    expect(icon?.getAttribute('role')).toEqual('img');
    expect(icon?.getAttribute('aria-label')).toEqual(STJ_ELIGIBLE_TEXT);
    expect(icon?.querySelector('svg')?.getAttribute('aria-hidden')).toEqual(
      'true',
    );
  });

  it('should render a hidden icon when the case is not eligible', () => {
    const container = renderStjEligibleIcon({});

    expect(
      container
        .querySelector(iconSelector)
        ?.classList.contains('visibility-hidden'),
    ).toBe(true);
  });

  it('should render a desktop tooltip icon and a mobile dialog button when onClick is provided for an eligible case', () => {
    const container = renderStjEligibleIcon({
      isStjEligible: true,
      onClick: jest.fn(),
    });

    expect(
      container
        .querySelector(`[data-viewport="desktop"] ${iconSelector}`)
        ?.getAttribute('title'),
    ).toEqual(STJ_ELIGIBLE_TEXT);

    const mobileButton = container.querySelector(
      `[data-viewport="mobile"] ${iconSelector}`,
    );
    expect(mobileButton?.getAttribute('aria-label')).toEqual(STJ_ELIGIBLE_TEXT);
    expect(mobileButton?.getAttribute('aria-haspopup')).toEqual('dialog');
  });

  it('should render only the tooltip icon when onClick is not provided', () => {
    const container = renderStjEligibleIcon({ isStjEligible: true });

    expect(container.querySelector('[data-viewport]')).toBeNull();
    expect(container.querySelector('button')).toBeNull();
    expect(container.querySelector(iconSelector)).not.toBeNull();
  });

  it('should render only a hidden icon when onClick is provided for a case that is not eligible', () => {
    const container = renderStjEligibleIcon({ onClick: jest.fn() });

    expect(container.querySelector('[data-viewport]')).toBeNull();
    expect(container.querySelector('button')).toBeNull();
    expect(
      container
        .querySelector(iconSelector)
        ?.classList.contains('visibility-hidden'),
    ).toBe(true);
  });

  it('should call onClick when the mobile button is pressed', () => {
    const onClick = jest.fn();
    renderStjEligibleIcon({ isStjEligible: true, onClick });

    expect(capturedMobileClickHandler).toBeDefined();
    capturedMobileClickHandler?.();

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
