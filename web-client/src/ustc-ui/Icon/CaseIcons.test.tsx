import { CaseIcons } from './CaseIcons';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';

jest.mock('@web-client/ustc-ui/Icon/ConsolidatedCaseIcon', () => ({
  ConsolidatedCaseIcon: () => null,
}));

let capturedStjClickHandler: (() => void) | undefined;

jest.mock('@web-client/ustc-ui/Icon/StjEligibleIcon', () => ({
  StjEligibleIcon: ({
    docketNumber,
    isStjEligible,
    onClick,
  }: {
    docketNumber: string;
    isStjEligible: boolean;
    onClick?: () => void;
  }) => {
    capturedStjClickHandler = onClick;

    return (
      <span
        data-docket-number={docketNumber}
        data-is-stj-eligible={String(isStjEligible)}
        data-testid="stj-eligible-icon"
      />
    );
  },
}));

const baseFormattedCase = {
  docketNumber: '101-26',
  isAgedCase: false,
  isSealed: false,
  isStjEligible: true,
  remoteTrialGranted: false,
};

const renderCaseIcons = (
  props: Partial<React.ComponentProps<typeof CaseIcons>>,
): HTMLElement => {
  const container = window.document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <CaseIcons formattedCase={baseFormattedCase} {...props} />,
  );
  return container;
};

describe('CaseIcons', () => {
  beforeEach(() => {
    capturedStjClickHandler = undefined;
  });

  it('should render StjEligibleIcon with the docket number and STJ eligibility of the case', () => {
    const container = renderCaseIcons({});

    const stjIcon = container.querySelector(
      '[data-testid="stj-eligible-icon"]',
    );
    expect(stjIcon?.getAttribute('data-docket-number')).toEqual('101-26');
    expect(stjIcon?.getAttribute('data-is-stj-eligible')).toEqual('true');
  });

  it('should render StjEligibleIcon as not eligible when isStjEligible is missing from the case', () => {
    const { isStjEligible: _isStjEligible, ...caseWithoutStj } =
      baseFormattedCase;

    const container = renderCaseIcons({ formattedCase: caseWithoutStj });

    expect(
      container
        .querySelector('[data-testid="stj-eligible-icon"]')
        ?.getAttribute('data-is-stj-eligible'),
    ).toEqual('false');
  });

  it('should pass onStjEligibleIconClick to StjEligibleIcon as its click handler', () => {
    const onStjEligibleIconClick = jest.fn();
    renderCaseIcons({ onStjEligibleIconClick });

    expect(capturedStjClickHandler).toBeDefined();
    capturedStjClickHandler?.();

    expect(onStjEligibleIconClick).toHaveBeenCalledTimes(1);
  });
});
