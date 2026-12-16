import { clearModalSequence } from './clearModalSequence';
import { clearPdfPreviewUrlAction } from '../actions/clearPdfPreviewUrlAction';
import { removePdfFromCaseAction } from '../actions/removePdfFromCaseAction';
import { setDocumentUploadModeSequence } from './setDocumentUploadModeSequence';
import { unsetDocketEntryIdAction } from '../actions/unsetDocketEntryIdAction';
import { updateOrderForCdsAction } from '../actions/StartCaseInternal/updateOrderForCdsAction';
import { updateOrderForDesignatingPlaceOfTrialAction } from '../actions/updateOrderForDesignatingPlaceOfTrialAction';

export const deleteUploadedPdfSequence = [
  removePdfFromCaseAction,
  unsetDocketEntryIdAction,
  clearPdfPreviewUrlAction,
  setDocumentUploadModeSequence,
  clearModalSequence,
  updateOrderForDesignatingPlaceOfTrialAction,
  updateOrderForCdsAction,
];
