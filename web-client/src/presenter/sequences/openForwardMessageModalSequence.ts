import { clearStaleMessageModalStateAction } from '../actions/clearStaleMessageModalStateAction';
import { clearModalStateAction } from '../actions/clearModalStateAction';
import { getJudgesChambersSequence } from '@web-client/presenter/sequences/getJudgesChambersSequence';
import { getMostRecentMessageInThreadAction } from '../actions/getMostRecentMessageInThreadAction';
import { setForwardMessageModalDialogModalStateAction } from '../actions/WorkItem/setForwardMessageModalDialogModalStateAction';
import { setShowModalFactoryAction } from '../actions/setShowModalFactoryAction';
import { stopShowValidationAction } from '../actions/stopShowValidationAction';

export const openForwardMessageModalSequence = [
  stopShowValidationAction,
  clearModalStateAction,
  clearStaleMessageModalStateAction,
  getMostRecentMessageInThreadAction,
  getJudgesChambersSequence,
  setForwardMessageModalDialogModalStateAction,
  setShowModalFactoryAction('ForwardMessageModal'),
];
