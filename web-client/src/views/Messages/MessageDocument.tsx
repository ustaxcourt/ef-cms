import { Button } from '../../ustc-ui/Button/Button';
import { ConfirmInitiateServiceModal } from '../ConfirmInitiateServiceModal';
import { PdfViewer } from '../../ustc-ui/PdfPreview/PdfViewer';
import { ViewerDocument } from '@web-client/presenter/state';
import { connect } from '@web-client/presenter/shared.cerebral';
import { sequences } from '@web-client/presenter/app.cerebral';
import { state } from '@web-client/presenter/app.cerebral';
import React from 'react';
import classNames from 'classnames';

export const MessageDocument = connect(
  {
    caseDetail: state.caseDetail,
    editUnsignedDraftDocumentSequence:
      sequences.editUnsignedDraftDocumentSequence,
    iframeSrc: state.iframeSrc,
    messageDocumentHelper: state.messageDocumentHelper,
    messageViewerDocumentToDisplay: state.messageViewerDocumentToDisplay,
    navigateToStatusReportOrderSequence:
      sequences.navigateToStatusReportOrderSequence,
    navigateToPathAndSetRedirectUrlSequence:
      sequences.navigateToPathAndSetRedirectUrlSequence,
    openCaseDocumentDownloadUrlSequence:
      sequences.openCaseDocumentDownloadUrlSequence,
    openConfirmEditModalSequence: sequences.openConfirmEditModalSequence,
    openConfirmRemoveSignatureModalSequence:
      sequences.openConfirmRemoveSignatureModalSequence,
    openConfirmServeCourtIssuedDocumentSequence:
      sequences.openConfirmServeCourtIssuedDocumentSequence,
    openConfirmServePaperFiledDocumentSequence:
      sequences.openConfirmServePaperFiledDocumentSequence,
    parentMessageId: state.parentMessageId,
    serveCourtIssuedDocumentSequence:
      sequences.serveCourtIssuedDocumentSequence,
    servePaperFiledDocumentSequence: sequences.servePaperFiledDocumentSequence,
    showModal: state.modal.showModal,
  },
  function MessageDocument({
    caseDetail,
    editUnsignedDraftDocumentSequence,
    iframeSrc,
    messageDocumentHelper,
    messageViewerDocumentToDisplay,
    navigateToStatusReportOrderSequence,
    navigateToPathAndSetRedirectUrlSequence,
    openCaseDocumentDownloadUrlSequence,
    openConfirmEditModalSequence,
    openConfirmRemoveSignatureModalSequence,
    openConfirmServeCourtIssuedDocumentSequence,
    openConfirmServePaperFiledDocumentSequence,
    parentMessageId,
    serveCourtIssuedDocumentSequence,
    servePaperFiledDocumentSequence,
    showModal,
  }) {
    const messageDocumentActions = (
      viewerDocument: ViewerDocument,
    ): React.JSX.Element => (
      <div className="message-document-actions">
        {messageDocumentHelper.showEditButtonNotSigned && (
          <Button
            link
            data-testid="edit-unsigned-document-button"
            icon="edit"
            onClick={() =>
              editUnsignedDraftDocumentSequence({
                caseDetail,
                docketEntryIdToEdit: messageDocumentHelper.docketEntryId,
                documentType: messageDocumentHelper.documentType,
                parentMessageId,
              })
            }
          >
            Edit
          </Button>
        )}
        {messageDocumentHelper.showEditButtonSigned && (
          <Button
            link
            data-testid="edit-signed-document-button"
            icon="edit"
            onClick={() =>
              openConfirmEditModalSequence({
                docketEntryIdToEdit: viewerDocument.documentId,
                docketNumber: caseDetail.docketNumber,
                parentMessageId,
                redirectUrl: messageDocumentHelper.messageDetailLink,
              })
            }
          >
            Edit
          </Button>
        )}
        {messageDocumentHelper.showEditCorrespondenceButton && (
          <Button
            link
            href={messageDocumentHelper.editCorrespondenceLink}
            icon="edit"
          >
            Edit
          </Button>
        )}
        {messageDocumentHelper.showApplySignatureButton && (
          <Button
            link
            href={messageDocumentHelper.applySignatureLink}
            icon="pencil-alt"
          >
            Apply Signature
          </Button>
        )}
        {messageDocumentHelper.showRemoveSignatureButton && (
          <Button
            link
            icon="pencil-alt"
            onClick={() =>
              openConfirmRemoveSignatureModalSequence({
                docketEntryIdToEdit: viewerDocument.documentId,
              })
            }
          >
            Remove Signature
          </Button>
        )}
        {messageDocumentHelper.showAddDocketEntryButton && (
          <Button
            link
            href={messageDocumentHelper.addDocketEntryLink}
            icon="plus-circle"
          >
            Add Docket Entry
          </Button>
        )}
        {messageDocumentHelper.showServeCourtIssuedDocumentButton && (
          <Button
            link
            icon="paper-plane"
            iconColor="white"
            onClick={() => {
              openConfirmServeCourtIssuedDocumentSequence({
                docketEntryId: viewerDocument.documentId,
                redirectUrl: messageDocumentHelper.messageDetailLink,
              });
            }}
          >
            Serve
          </Button>
        )}
        {messageDocumentHelper.showServePaperFiledDocumentButton && (
          <Button
            link
            icon="paper-plane"
            iconColor="white"
            onClick={() => {
              openConfirmServePaperFiledDocumentSequence({
                docketEntryId: viewerDocument.documentId,
                redirectUrl: messageDocumentHelper.messageDetailLink,
              });
            }}
          >
            Serve
          </Button>
        )}
        {messageDocumentHelper.showServePetitionButton && (
          <Button
            link
            href={messageDocumentHelper.servePetitionLink}
            icon="paper-plane"
            iconColor="white"
          >
            Review and Serve Petition
          </Button>
        )}
        {messageDocumentHelper.showSignStipulatedDecisionButton && (
          <Button
            link
            href={messageDocumentHelper.applySignatureLink}
            icon="pencil-alt"
          >
            Sign Stipulated Decision
          </Button>
        )}
        {messageDocumentHelper.showOrderResponseButton && (
          <Button
            link
            data-testid="order-response-button"
            icon="edit"
            onClick={() => {
              navigateToPathAndSetRedirectUrlSequence({
                path: messageDocumentHelper.motionOrderResponseFromMessagesLink,
                redirectUrl: messageDocumentHelper.messageDetailLink,
              });
            }}
          >
            Order Response
          </Button>
        )}
        {messageDocumentHelper.showGrantDenyMotionButton && (
          <Button
            link
            data-testid="grant-deny-motion"
            icon="stamp"
            onClick={() => {
              navigateToPathAndSetRedirectUrlSequence({
                path: messageDocumentHelper.grantDenyMotionFromMessagesLink,
                redirectUrl: messageDocumentHelper.messageDetailLink,
              });
            }}
          >
            Grant/Deny
          </Button>
        )}
        {messageDocumentHelper.showStatusReportOrderButton && (
          <Button
            link
            data-testid="status-report-order-button"
            icon="edit"
            onClick={() => {
              navigateToStatusReportOrderSequence({
                path: messageDocumentHelper.statusReportOrderFromMessagesLink,
                statusReportFilingDate: messageDocumentHelper.filingDate,
                statusReportIndex: messageDocumentHelper.index,
              });
            }}
          >
            Order Report
          </Button>
        )}

        <Button
          link
          icon="file-pdf"
          iconColor="white"
          onClick={() =>
            openCaseDocumentDownloadUrlSequence({
              docketEntryId: viewerDocument.documentId,
              docketNumber: caseDetail.docketNumber,
            })
          }
        >
          View Full PDF
        </Button>
      </div>
    );
    return (
      <div
        className={classNames(
          'document-viewer--documents',
          !messageViewerDocumentToDisplay && 'border border-base-lighter',
        )}
      >
        {!messageViewerDocumentToDisplay && (
          <div className="padding-2">There are no attachments to preview</div>
        )}

        {messageViewerDocumentToDisplay &&
          messageDocumentHelper.showDocumentNotSignedAlert && (
            <div className="text-align-right text-secondary-dark text-semibold margin-bottom-1">
              Signature required for this document.
            </div>
          )}
        {messageViewerDocumentToDisplay &&
          messageDocumentHelper.showServiceWarning && (
            <div className="text-align-right text-secondary-dark text-semibold margin-bottom-1">
              Document cannot be served until the Petition is served.
            </div>
          )}
        {messageViewerDocumentToDisplay &&
          messageDocumentHelper.showLeadCaseWarning && (
            <div className="text-align-right text-secondary-dark text-semibold margin-bottom-1">
              This document can only be served from the lead case in a
              consolidated group. This is a member case.
            </div>
          )}

        {messageViewerDocumentToDisplay && messageDocumentHelper.archived && (
          <div className="archived-document-frame">
            This document was deleted.
          </div>
        )}

        {messageViewerDocumentToDisplay && !messageDocumentHelper.archived && (
          <>
            {messageDocumentActions(messageViewerDocumentToDisplay)}

            {!process.env.CI && (
              <PdfViewer
                src={iframeSrc}
                title={messageViewerDocumentToDisplay.documentTitle}
              />
            )}
            {showModal == 'ConfirmInitiateCourtIssuedFilingServiceModal' && (
              <ConfirmInitiateServiceModal
                confirmSequence={serveCourtIssuedDocumentSequence}
                documentTitle={messageViewerDocumentToDisplay.documentTitle}
              />
            )}
            {showModal == 'ConfirmInitiatePaperFilingServiceModal' && (
              <ConfirmInitiateServiceModal
                confirmSequence={servePaperFiledDocumentSequence}
                documentTitle={messageViewerDocumentToDisplay.documentTitle}
              />
            )}
          </>
        )}
      </div>
    );
  },
);

MessageDocument.displayName = 'MessageDocument';
