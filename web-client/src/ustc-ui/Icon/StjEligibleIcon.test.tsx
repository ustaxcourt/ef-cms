import { STJ_ELIGIBLE_TEXT, StjEligibleIcon } from './StjEligibleIcon';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('@web-client/ustc-ui/Responsive/Responsive', () => ({
  Mobile: ({ children }: { children: React.ReactNode }) => (
    <div data-viewport="mobile">{children}</div>
  ),
  NonMobile: ({ children }: { children: React.ReactNode }) => (
    <div data-viewport="desktop">{children}</div>
  ),
}));

describe('StjEligibleIcon', () => {
  const docketNumber = '101-26';
  const iconTestId = 'case-stj-eligible-icon-101-26';

  const renderStatic = ({
    isStjEligible,
    onClick,
  }: {
    isStjEligible: boolean;
    onClick?: () => void;
  }): Document => {
    const markup = renderToStaticMarkup(
      <StjEligibleIcon
        docketNumber={docketNumber}
        isStjEligible={isStjEligible}
        onClick={onClick}
      />,
    );
    return new DOMParser().parseFromString(markup, 'text/html');
  };

  it('should render a visible icon with the STJ eligible title when the case is eligible', () => {
    const doc = renderStatic({ isStjEligible: true });

    const icon = doc.querySelector(`[data-testid="${iconTestId}"]`);
    expect(icon?.classList.contains('visibility-visible')).toBe(true);
    expect(icon?.getAttribute('title')).toBe(STJ_ELIGIBLE_TEXT);
  });

  it('should render a hidden icon when the case is not eligible', () => {
    const doc = renderStatic({ isStjEligible: false });

    const icon = doc.querySelector(`[data-testid="${iconTestId}"]`);
    expect(icon?.classList.contains('visibility-hidden')).toBe(true);
  });

  it('should render a desktop tooltip icon and a mobile dialog button when onClick is provided for an eligible case', () => {
    const doc = renderStatic({ isStjEligible: true, onClick: jest.fn() });

    const desktopIcon = doc.querySelector(
      `[data-viewport="desktop"] [data-testid="${iconTestId}"]`,
    );
    expect(desktopIcon?.getAttribute('title')).toBe(STJ_ELIGIBLE_TEXT);

    const mobileButton = doc.querySelector(
      `[data-viewport="mobile"] [data-testid="${iconTestId}"]`,
    );
    expect(mobileButton?.getAttribute('aria-label')).toBe(STJ_ELIGIBLE_TEXT);
    expect(mobileButton?.getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('should render only the tooltip icon when onClick is not provided', () => {
    const doc = renderStatic({ isStjEligible: true });

    expect(doc.querySelector('[data-viewport]')).toBeNull();
    expect(doc.querySelector('button')).toBeNull();
    expect(doc.querySelector(`[data-testid="${iconTestId}"]`)).not.toBeNull();
  });

  it('should render only a hidden icon when onClick is provided for a case that is not eligible', () => {
    const doc = renderStatic({ isStjEligible: false, onClick: jest.fn() });

    expect(doc.querySelector('[data-viewport]')).toBeNull();
    expect(doc.querySelector('button')).toBeNull();
    const icon = doc.querySelector(`[data-testid="${iconTestId}"]`);
    expect(icon?.classList.contains('visibility-hidden')).toBe(true);
  });

  it('should call onClick when the mobile button is pressed', () => {
    const onClick = jest.fn();
    const container = window.document.createElement('div');
    const root = createRoot(container);

    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    act(() => {
      root.render(
        <StjEligibleIcon
          isStjEligible
          docketNumber={docketNumber}
          onClick={onClick}
        />,
      );
    });

    const mobileButton = container.querySelector(
      `[data-viewport="mobile"] [data-testid="${iconTestId}"]`,
    ) as HTMLButtonElement;
    act(() => {
      mobileButton.click();
    });

    expect(onClick).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });

    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });
});
