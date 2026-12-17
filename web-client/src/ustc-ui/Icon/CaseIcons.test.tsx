import { CaseIcons } from './CaseIcons';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('@web-client/ustc-ui/Icon/ConsolidatedCaseIcon', () => ({
  ConsolidatedCaseIcon: () => null,
}));

const mockStjEligibleIcon = jest.fn((_props: unknown) => null);
jest.mock('@web-client/ustc-ui/Icon/StjEligibleIcon', () => ({
  StjEligibleIcon: (props: unknown) => mockStjEligibleIcon(props),
}));

describe('CaseIcons', () => {
  const baseFormattedCase = {
    docketNumber: '101-26',
    isAgedCase: false,
    isSealed: false,
    isStjEligible: true,
    remoteTrialGranted: false,
  };

  beforeEach(() => {
    mockStjEligibleIcon.mockClear();
  });

  it('should pass the docket number, STJ eligibility and click handler to StjEligibleIcon', () => {
    const onStjEligibleIconClick = jest.fn();

    renderToStaticMarkup(
      <CaseIcons
        formattedCase={baseFormattedCase}
        onStjEligibleIconClick={onStjEligibleIconClick}
      />,
    );

    expect(mockStjEligibleIcon).toHaveBeenCalledWith({
      docketNumber: '101-26',
      isStjEligible: true,
      onClick: onStjEligibleIconClick,
    });
  });

  it('should pass isStjEligible as false when it is missing from the case', () => {
    const { isStjEligible: _omit, ...caseWithoutStj } = baseFormattedCase;

    renderToStaticMarkup(<CaseIcons formattedCase={caseWithoutStj} />);

    expect(mockStjEligibleIcon).toHaveBeenCalledWith({
      docketNumber: '101-26',
      isStjEligible: false,
      onClick: undefined,
    });
  });
});
