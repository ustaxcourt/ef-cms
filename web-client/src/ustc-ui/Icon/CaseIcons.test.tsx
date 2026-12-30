import { CaseIcons, STJ_ELIGIBLE_TEXT } from './CaseIcons';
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

jest.mock('@web-client/ustc-ui/Icon/ConsolidatedCaseIcon', () => ({
  ConsolidatedCaseIcon: () => null,
}));

describe('CaseIcons', () => {
  const baseFormattedCase = {
    docketNumber: '101-26',
    isAgedCase: false,
    isSealed: false,
    isStjEligible: false,
    remoteTrialGranted: false,
  };
  const iconTestId = 'case-stj-eligible-icon-101-26';

  const renderStatic = (
    formattedCase: typeof baseFormattedCase,
    onStjEligibleIconClick?: () => void,
  ): Document => {
    const markup = renderToStaticMarkup(
      <CaseIcons
        formattedCase={formattedCase}
        onStjEligibleIconClick={onStjEligibleIconClick}
      />,
    );
    return new DOMParser().parseFromString(markup, 'text/html');
  };

  it('should always render the STJ eligible icon with visibility driven by isStjEligible', () => {
    const visibleDoc = renderStatic({
      ...baseFormattedCase,
      isStjEligible: true,
    });
    const visibleIcon = visibleDoc.querySelector(
      `[data-testid="${iconTestId}"]`,
    );
    expect(visibleIcon?.classList.contains('visibility-visible')).toBe(true);
    expect(visibleIcon?.getAttribute('title')).toBe(STJ_ELIGIBLE_TEXT);

    const hiddenDoc = renderStatic(baseFormattedCase);
    const hiddenIcon = hiddenDoc.querySelector(`[data-testid="${iconTestId}"]`);
    expect(hiddenIcon?.classList.contains('visibility-hidden')).toBe(true);
  });

  it('should render a desktop tooltip icon and mobile dialog button when onStjEligibleIconClick is provided for an eligible case', () => {
    const doc = renderStatic(
      { ...baseFormattedCase, isStjEligible: true },
      jest.fn(),
    );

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

  it('should render only the plain STJ icon when onStjEligibleIconClick is not provided', () => {
    const doc = renderStatic({ ...baseFormattedCase, isStjEligible: true });

    expect(doc.querySelector('[data-viewport]')).toBeNull();
    expect(doc.querySelector(`[data-testid="${iconTestId}"]`)).not.toBeNull();
  });

  it('should render only a hidden STJ icon when onStjEligibleIconClick is provided for a case that is not eligible', () => {
    const doc = renderStatic(baseFormattedCase, jest.fn());

    expect(doc.querySelector('[data-viewport]')).toBeNull();
    const icon = doc.querySelector(`[data-testid="${iconTestId}"]`);
    expect(icon?.classList.contains('visibility-hidden')).toBe(true);
    expect(doc.querySelector('button')).toBeNull();
  });

  it('should call onStjEligibleIconClick when the mobile button is pressed', () => {
    const onStjEligibleIconClick = jest.fn();
    const container = window.document.createElement('div');
    const root = createRoot(container);

    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    act(() => {
      root.render(
        <CaseIcons
          formattedCase={{ ...baseFormattedCase, isStjEligible: true }}
          onStjEligibleIconClick={onStjEligibleIconClick}
        />,
      );
    });

    const mobileButton = container.querySelector(
      `[data-viewport="mobile"] [data-testid="${iconTestId}"]`,
    ) as HTMLButtonElement;
    act(() => {
      mobileButton.click();
    });

    expect(onStjEligibleIconClick).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });

    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });
});
