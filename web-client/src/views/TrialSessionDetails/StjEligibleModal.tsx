import { ConfirmModal } from '@web-client/ustc-ui/Modal/ConfirmModal';
import { STJ_ELIGIBLE_TEXT } from '@web-client/ustc-ui/Icon/CaseIcons';
import { connect } from '@web-client/presenter/shared.cerebral';
import { sequences } from '@web-client/presenter/app.cerebral';
import React from 'react';

export const StjEligibleModal = connect(
  {
    clearModalSequence: sequences.clearModalSequence,
  },
  function StjEligibleModal({
    clearModalSequence,
  }: {
    clearModalSequence: () => void;
  }): React.ReactElement {
    return (
      <ConfirmModal
        noCancel
        className="stj-eligible-modal"
        confirmLabel="Close"
        showModalWhen="StjEligibleModal"
        title={STJ_ELIGIBLE_TEXT}
        onCancelSequence={clearModalSequence}
        onConfirmSequence={clearModalSequence}
      />
    );
  },
);

StjEligibleModal.displayName = 'StjEligibleModal';
