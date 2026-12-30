import { clearStaleMessageModalStateAction } from '../actions/clearStaleMessageModalStateAction';
import { clearModalStateAction } from '../actions/clearModalStateAction';
import { getJudgesChambersSequence } from '@web-client/presenter/sequences/getJudgesChambersSequence';
import { setCreateMessageModalDialogModalStateAction } from '../actions/WorkItem/setCreateMessageModalDialogModalStateAction';
import { setShowModalFactoryAction } from '../actions/setShowModalFactoryAction';
import { stopShowValidationAction } from '../actions/stopShowValidationAction';
import { showProgressSequenceDecorator } from '../utilities/showProgressSequenceDecorator';

export const openCreateMessageModalSequence = showProgressSequenceDecorator([
  stopShowValidationAction,
  clearModalStateAction,
  clearStaleMessageModalStateAction,
  getJudgesChambersSequence,
  setCreateMessageModalDialogModalStateAction,
  setShowModalFactoryAction('CreateMessageModal'),
]);
