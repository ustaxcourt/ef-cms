import { AddressDisplay } from './CaseDetail/AddressDisplay';
import { Button } from '../ustc-ui/Button/Button';
import { CaseDetailHeader } from './CaseDetail/CaseDetailHeader';
import { ErrorNotification } from './ErrorNotification';
import { FormCancelModalDialog } from './FormCancelModalDialog';
import { MatchingEmailFoundModal } from './CaseDetail/MatchingEmailFoundModal';
import { NoMatchingEmailFoundModal } from './CaseDetail/NoMatchingEmailFoundModal';
import { RemoveRespondentCounselModal } from './CaseDetail/RemoveRespondentCounselModal';
import { ServiceIndicatorRadios } from './ServiceIndicatorRadios';
import { connect } from '@web-client/presenter/shared.cerebral';
import { sequences } from '@web-client/presenter/app.cerebral';
import { state } from '@web-client/presenter/app.cerebral';
import React from 'react';

export const EditRespondentCounsel = connect(
  {
    closeModalAndReturnToCaseDetailSequence:
      sequences.closeModalAndReturnToCaseDetailSequence,
    form: state.form,
    formCancelToggleCancelSequence: sequences.formCancelToggleCancelSequence,
    openRemoveRespondentCounselModalSequence:
      sequences.openRemoveRespondentCounselModalSequence,
    screenMetadata: state.screenMetadata,
    showModal: state.modal.showModal,
    submitEditRespondentCounselSequence:
      sequences.submitEditRespondentCounselSequence,
    validateEditRespondentCounselSequence:
      sequences.validateEditRespondentCounselSequence,
    validationErrors: state.validationErrors,
  },
  function EditRespondentCounsel({
    closeModalAndReturnToCaseDetailSequence,
    form,
    formCancelToggleCancelSequence,
    openRemoveRespondentCounselModalSequence,
    showModal,
    submitEditRespondentCounselSequence,
    validateEditRespondentCounselSequence,
    validationErrors,
  }) {
    return (
      <>
        <CaseDetailHeader />
        <section className="usa-section grid-container">
          <ErrorNotification />

          <h2>Edit Respondent Counsel</h2>

          <div className="blue-container margin-bottom-5">
            <div className="usa-form-group">
              <address aria-labelledby="practitioner-label">
                {form.name && (
                  <AddressDisplay
                    boldName
                    showEmail
                    contact={{
                      ...form,
                      ...form.contact,
                    }}
                    nameOverride={form.name}
                  />
                )}
              </address>

              <div className="margin-top-2">
                <ServiceIndicatorRadios
                  bind={'form'}
                  getValidationError={() => validationErrors?.serviceIndicator}
                  validateSequence={validateEditRespondentCounselSequence}
                />
              </div>
            </div>
          </div>

          <div className="display-flex flex-column mobile-lg:flex-row flex-justify flex-align-center text-align-center">
            <div>
              <Button
                id="submit-edit-respondent-information"
                onClick={() => {
                  submitEditRespondentCounselSequence();
                }}
              >
                Save
              </Button>
              <Button
                link
                onClick={() => {
                  formCancelToggleCancelSequence();
                }}
              >
                Cancel
              </Button>
            </div>
            <Button
              link
              className="red-warning"
              data-testid="remove-respondent-btn"
              icon="trash"
              id="remove-respondent-btn"
              onClick={() => {
                openRemoveRespondentCounselModalSequence();
              }}
            >
              Remove respondent counsel
            </Button>
          </div>
        </section>

        {showModal === 'FormCancelModalDialog' && (
          <FormCancelModalDialog
            onCancelSequence={closeModalAndReturnToCaseDetailSequence}
          />
        )}
        {showModal === 'MatchingEmailFoundModal' && <MatchingEmailFoundModal />}
        {showModal === 'NoMatchingEmailFoundModal' && (
          <NoMatchingEmailFoundModal />
        )}
        {showModal === 'RemoveRespondentCounselModal' && (
          <RemoveRespondentCounselModal />
        )}
      </>
    );
  },
);

EditRespondentCounsel.displayName = 'EditRespondentCounsel';
