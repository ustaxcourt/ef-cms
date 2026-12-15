import { Button } from '../../ustc-ui/Button/Button';
import { Button as DawsonButton } from '../../dawson-ui/ui/button';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { FormGroup } from '../../ustc-ui/FormGroup/FormGroup';
import { connect } from '@web-client/presenter/shared.cerebral';
import { sequences } from '@web-client/presenter/app.cerebral';
import { state } from '@web-client/presenter/app.cerebral';
import React from 'react';
import { FormattedAttachment } from '@web-client/business/utilities/formatAttachments';
import classNames from 'classnames';
const getDocumentOption = doc => {
  const documentTitle = doc.title.substr(0, 100);

  return (
    <option
      disabled={doc.isAlreadyAttached}
      key={doc.docketEntryId}
      value={`${doc.docketEntryId}`}
    >
      {doc.index != null ? `${doc.index} - ` : ''}
      {doc.createdAtFormatted} - {documentTitle}
    </option>
  );
};

const getCorrespondenceOption = doc => {
  const title = doc.documentTitle || doc.documentType;
  const documentTitle = title.substr(0, 100);
  return (
    <option
      disabled={doc.isAlreadyAttached}
      key={doc.correspondenceId}
      value={`${doc.correspondenceId}`}
    >
      {documentTitle}
    </option>
  );
};

export const MessageModalAttachments = connect(
  {
    form: state.modal.form,
    messageModalHelper: state.messageModalHelper,
    updateMessageModalAttachmentsSequence:
      sequences.updateMessageModalAttachmentsSequence,
    updateScreenMetadataSequence: sequences.updateScreenMetadataSequence,
    validateCreateMessageInModalSequence:
      sequences.validateCreateMessageInModalSequence,
    openMessageAttachmentDocumentSequence:
      sequences.openMessageAttachmentDocumentSequence,
  },
  function MessageModalAttachments({
    form,
    messageModalHelper,
    updateMessageModalAttachmentsSequence,
    updateScreenMetadataSequence,
    validateCreateMessageInModalSequence,
    openMessageAttachmentDocumentSequence,
  }) {
    return (
      <>
        {messageModalHelper.showMessageAttachments && (
          <div className="margin-bottom-20">
            <div>
              <FontAwesomeIcon
                className="fa-icon-black"
                icon="file-pdf"
                size="1x"
              />
              <span className="margin-left-1 semi-bold">Attachment(s)</span>
            </div>
            {form.attachments.map(doc => {
              return (
                <div className="margin-top-1" key={doc.documentId}>
                  <div className="grid-row">
                    <div className="grid-col-10">
                      <MessageAttachmentDocument
                        doc={doc}
                        messageModalHelper={messageModalHelper}
                        openMessageAttachmentDocumentSequence={
                          openMessageAttachmentDocumentSequence
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            {form.draftAttachments.map(doc => {
              return (
                <div className="margin-top-1" key={doc.documentId}>
                  <div className="grid-row message-modal-add-document-form">
                    <div className="grid-col-10">
                      <MessageAttachmentDocument
                        doc={doc}
                        messageModalHelper={messageModalHelper}
                        openMessageAttachmentDocumentSequence={
                          openMessageAttachmentDocumentSequence
                        }
                      />
                    </div>
                    <div className="grid-col-2">
                      <Button
                        iconRight
                        link
                        className="text-no-underline hide-on-mobile margin-right-0 padding-top-0 message-modal-remove-button"
                        icon="times-circle"
                        onClick={() => {
                          updateMessageModalAttachmentsSequence({
                            action: 'remove',
                            documentId: doc.documentId,
                          });
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {messageModalHelper.showAddDocumentForm && (
          <FormGroup>
            <label className="usa-label" htmlFor="document">
              Add document(s) <span className="usa-hint">(optional)</span>
            </label>
            <select
              className="usa-select"
              data-testid="select-document"
              id="document"
              name="document"
              onChange={e => {
                updateMessageModalAttachmentsSequence({
                  action: 'add',
                  documentId: e.target.value,
                });
                updateScreenMetadataSequence({
                  key: 'showAddDocumentForm',
                  value: false,
                });
                validateCreateMessageInModalSequence();
              }}
            >
              <option value="">- Select -</option>
              {messageModalHelper.hasDraftDocuments && (
                <optgroup label="Draft documents">
                  {messageModalHelper.draftDocuments.map(getDocumentOption)}
                </optgroup>
              )}

              {messageModalHelper.hasDocuments && (
                <optgroup label="Docket record">
                  {messageModalHelper.documents.map(getDocumentOption)}
                </optgroup>
              )}

              {messageModalHelper.hasCorrespondence && (
                <optgroup label="Correspondence">
                  {messageModalHelper.correspondence.map(
                    getCorrespondenceOption,
                  )}
                </optgroup>
              )}
            </select>
          </FormGroup>
        )}

        {messageModalHelper.showAddMoreDocumentsButton && (
          <Button
            link
            className="modal-button-link"
            icon="plus-circle"
            iconColor="blue"
            onClick={() => {
              updateScreenMetadataSequence({
                key: 'showAddDocumentForm',
                value: true,
              });
            }}
          >
            Add More Document(s)
          </Button>
        )}
      </>
    );
  },
);

MessageModalAttachments.displayName = 'MessageModalAttachments';

function MessageAttachmentDocument({
  doc,
  messageModalHelper,
  openMessageAttachmentDocumentSequence,
}: {
  doc: FormattedAttachment;
  messageModalHelper: typeof state.messageModalHelper;
  openMessageAttachmentDocumentSequence: Function;
}) {
  return doc.documentId && !doc.archived ? (
    <DawsonButton
      data-testid={`open-message-attachment-document-${doc.documentId}`}
      variant={'primaryTertiary'}
      className={classNames(
        'tw:leading-7',
        'tw:text-[1.06rem]!',
        'tw:py-0',
        'tw:whitespace-normal',
        'tw:text-left',
        'tw:mr-4',
      )}
      onClick={() => {
        const { docketNumber } = messageModalHelper;
        return openMessageAttachmentDocumentSequence({
          docketNumber,
          documentId: doc.documentId,
        });
      }}
    >
      {doc.index != null ? `${doc.index} - ` : ''}
      {doc.documentTitle}
    </DawsonButton>
  ) : (
    <div
      className={classNames('tw:leading-7', 'tw:text-[1.06rem]')}
      data-testid={`message-attachment-document-${doc.documentId}`}
    >
      {doc.index != null ? `${doc.index} - ` : ''}
      {doc.documentTitle}
    </div>
  );
}
