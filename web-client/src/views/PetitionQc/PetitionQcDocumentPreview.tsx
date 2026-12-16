import { PetitionQcScanBatchPreviewer } from '../PetitionQcScanBatchPreviewer';
import { connect } from '@web-client/presenter/shared.cerebral';
import { sequences, state } from '@web-client/presenter/app.cerebral';
import React from 'react';

type PetitionQcDocumentPreviewProps = {
  title: string;
};

export const PetitionQcDocumentPreview: React.FC<PetitionQcDocumentPreviewProps> =
  connect(
    {
      documentSelectedForPreview:
        state.currentViewMetadata.documentSelectedForPreview,
      petitionQcHelper: state.petitionQcHelper,
      validateCaseDetailSequence: sequences.validateCaseDetailSequence,
    },
    function PetitionQcDocumentPreview({
      documentSelectedForPreview,
      petitionQcHelper,
      validateCaseDetailSequence,
    }) {
      if (!documentSelectedForPreview) {
        return null;
      }

      return (
        <>
          <PetitionQcScanBatchPreviewer
            documentTabs={petitionQcHelper.documentTabsToDisplay}
            documentType={documentSelectedForPreview}
            scanOnly={false}
            title="Add Document(s)"
            validateSequence={validateCaseDetailSequence}
          />
        </>
      );
    },
  );

PetitionQcDocumentPreview.displayName = 'PetitionQcDocumentPreview';
