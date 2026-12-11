import { state } from '@web-client/presenter/app.cerebral';
import { formatMessage } from '../computeds/formattedMessageDetail';

export const getDefaultAttachmentViewerDocumentToDisplayAction = ({
  applicationContext,
  get,
  props,
}: ActionProps) => {
  const viewerDocumentToDisplayFromState = get(
    state.messageViewerDocumentToDisplay,
  );
  let documentId = get(state.documentId);
  const { mostRecentMessage } = props;
  if (!documentId) {
    ({ documentId } = props);
  }
  const existingDocumentId = viewerDocumentToDisplayFromState?.documentId;

  // Keep the current viewer document only if it is the requested document.
  // A viewer document with no documentId (for example "[ Document Unavailable ]")
  // must not stop the next message from selecting its own attachment.
  if (existingDocumentId && existingDocumentId === documentId) {
    return { messageViewerDocumentToDisplay: viewerDocumentToDisplayFromState };
  }

  const { attachments } = mostRecentMessage;

  let messageViewerDocumentToDisplay = null;

  if (attachments && attachments.length) {
    const caseDetail = get(state.caseDetail);
    const formattedMessage = formatMessage({
      applicationContext,
      caseDetail,
      message: mostRecentMessage,
    });

    messageViewerDocumentToDisplay = formattedMessage.attachments.find(
      attachment => {
        return attachment.documentId === attachments[0].documentId;
      },
    );

    if (documentId) {
      const foundDocument = formattedMessage.attachments.find(
        attachment => attachment.documentId === documentId,
      );

      if (foundDocument) {
        messageViewerDocumentToDisplay = foundDocument;
      }
    }
  }

  // Return null (not {}) when there is nothing to preview. A truthy empty
  // object renders the PDF viewer, and the next message would reuse it.
  return {
    messageViewerDocumentToDisplay: messageViewerDocumentToDisplay || null,
  };
};
