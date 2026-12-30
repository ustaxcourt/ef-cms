import { clearStaleMessageModalStateAction } from '../actions/clearStaleMessageModalStateAction';
import { clearModalStateAction } from '../actions/clearModalStateAction';
import { getMostRecentMessageInThreadAction } from '../actions/getMostRecentMessageInThreadAction';
import { setReplyToMessageModalDialogModalStateAction } from '../actions/WorkItem/setReplyToMessageModalDialogModalStateAction';
import { setShowModalFactoryAction } from '../actions/setShowModalFactoryAction';
import { stopShowValidationAction } from '../actions/stopShowValidationAction';

export const openReplyToMessageModalSequence = [
  stopShowValidationAction,
  clearModalStateAction,
  clearStaleMessageModalStateAction,
  getMostRecentMessageInThreadAction,
  setReplyToMessageModalDialogModalStateAction,
  setShowModalFactoryAction('ReplyToMessageModal'),
];
