import { STJ_ELIGIBLE_TEXT } from '@web-client/ustc-ui/Icon/StjEligibleIcon';
import { StjEligibleModal as ConnectedStjEligibleModal } from './StjEligibleModal';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('@web-client/presenter/shared.cerebral', () => ({
  connect: (_bindings: unknown, component: unknown) => component,
}));

jest.mock('@web-client/ustc-ui/Modal/ConfirmModal', () => ({
  ConfirmModal: ({
    className,
    confirmLabel,
    noCancel,
    onCancelSequence,
    onConfirmSequence,
    showModalWhen,
    title,
  }: {
    className: string;
    confirmLabel: string;
    noCancel: boolean;
    onCancelSequence: () => void;
    onConfirmSequence: () => void;
    showModalWhen: string;
    title: string;
  }) => (
    <div
      data-confirm-label={confirmLabel}
      data-modal-class={className}
      data-no-cancel={String(noCancel)}
      data-show-modal-when={showModalWhen}
      data-title={title}
      data-testid="stj-eligible-confirm-modal"
    >
      <button
        data-testid="stj-eligible-confirm-close"
        type="button"
        onClick={onConfirmSequence}
      />
      <button
        data-testid="stj-eligible-cancel-close"
        type="button"
        onClick={onCancelSequence}
      />
    </div>
  ),
}));

const StjEligibleModal = ConnectedStjEligibleModal as unknown as React.FC<{
  clearModalSequence: () => void;
}>;

describe('StjEligibleModal', () => {
  const clearModalSequence = jest.fn();

  const renderStatic = (): Document => {
    const markup = renderToStaticMarkup(
      <StjEligibleModal clearModalSequence={clearModalSequence} />,
    );
    return new DOMParser().parseFromString(markup, 'text/html');
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should show the STJ eligible text as the title', () => {
    const doc = renderStatic();
    const modal = doc.querySelector(
      '[data-testid="stj-eligible-confirm-modal"]',
    );
    expect(modal?.getAttribute('data-title')).toBe(STJ_ELIGIBLE_TEXT);
  });

  it('should show only a Close button', () => {
    const doc = renderStatic();
    const modal = doc.querySelector(
      '[data-testid="stj-eligible-confirm-modal"]',
    );
    expect(modal?.getAttribute('data-confirm-label')).toBe('Close');
    expect(modal?.getAttribute('data-no-cancel')).toBe('true');
  });

  it('should use the STJ eligible modal class for the design styles', () => {
    const doc = renderStatic();
    const modal = doc.querySelector(
      '[data-testid="stj-eligible-confirm-modal"]',
    );
    expect(modal?.getAttribute('data-modal-class')).toBe('stj-eligible-modal');
  });

  it('should show only when the STJ eligible modal is open', () => {
    const doc = renderStatic();
    const modal = doc.querySelector(
      '[data-testid="stj-eligible-confirm-modal"]',
    );
    expect(modal?.getAttribute('data-show-modal-when')).toBe(
      'StjEligibleModal',
    );
  });

  it('should close the modal when Close is pressed', () => {
    const container = window.document.createElement('div');
    const root = createRoot(container);

    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    act(() => {
      root.render(<StjEligibleModal clearModalSequence={clearModalSequence} />);
    });

    const confirmButton = container.querySelector(
      '[data-testid="stj-eligible-confirm-close"]',
    ) as HTMLButtonElement;
    act(() => {
      confirmButton.click();
    });

    expect(clearModalSequence).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });

    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it('should close the modal when the header close control is pressed', () => {
    const container = window.document.createElement('div');
    const root = createRoot(container);

    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    act(() => {
      root.render(<StjEligibleModal clearModalSequence={clearModalSequence} />);
    });

    const cancelButton = container.querySelector(
      '[data-testid="stj-eligible-cancel-close"]',
    ) as HTMLButtonElement;
    act(() => {
      cancelButton.click();
    });

    expect(clearModalSequence).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });

    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });
});
