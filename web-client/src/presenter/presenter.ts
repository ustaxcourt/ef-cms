/* eslint-disable max-lines */
import { ActionError } from './errors/ActionError';
import { ClientApplicationContext } from '../applicationContext';
import { GatewayTimeoutError } from './errors/GatewayTimeoutError';
import { InvalidRequestError } from './errors/InvalidRequestError';
import { NotFoundError } from './errors/NotFoundError';
import { ServerInvalidResponseError } from './errors/ServerInvalidResponseError';
import { UnauthorizedRequestError } from './errors/UnauthorizedRequestError';
import { UnidentifiedUserError } from './errors/UnidentifiedUserError';
import { addAnotherIrsNoticeToFormSequence } from '@web-client/presenter/sequences/addAnotherIrsNoticeToFormSequence';
import { addCaseToTrialSessionSequence } from './sequences/addCaseToTrialSessionSequence';
import { addFactOrReasonSequence } from '@web-client/presenter/sequences/addFactOrReasonSequence';
import { addMinuteSheetFormRowSequence } from './sequences/TrialSessionMinutes/addMinuteSheetFormRowSequence';
import { addPenaltyInputSequence } from './sequences/addPenaltyInputSequence';
import { addStatisticToFormSequence } from './sequences/addStatisticToFormSequence';
import { addSupportingDocumentToFormSequence } from './sequences/addSupportingDocumentToFormSequence';
import { adminContactUpdateCompleteSequence } from './sequences/adminContactUpdateCompleteSequence';
import { adminContactUpdateInitialUpdateCompleteSequence } from './sequences/adminContactUpdateInitialUpdateCompleteSequence';
import { adminContactUpdateProgressSequence } from './sequences/adminContactUpdateProgressSequence';
import { advancedSearchTabChangeSequence } from './sequences/advancedSearchTabChangeSequence';
import { archiveDraftDocumentModalSequence } from './sequences/archiveDraftDocumentModalSequence';
import { archiveDraftDocumentSequence } from './sequences/archiveDraftDocumentSequence';
import { assignSelectedWorkItemsSequence } from './sequences/assignSelectedWorkItemsSequence';
import { associateIrsPractitionerWithCaseSequence } from './sequences/CaseAssociation/associateIrsPractitionerWithCaseSequence';
import { associatePrivatePractitionerWithCaseSequence } from './sequences/CaseAssociation/associatePrivatePractitionerWithCaseSequence';
import { autoSaveTrialSessionWorkingCopySequence } from './sequences/autoSaveTrialSessionWorkingCopySequence';
import {
  batchCompleteMessageSequence,
  completeMessageErrorSequence,
  completeMessageSuccessSequence,
} from './sequences/batchCompleteMessageSequence';
import { batchDownloadDocketEntriesSequence } from '@web-client/presenter/sequences/batchDownloadDocketEntriesSequence';
import { batchDownloadErrorSequence } from './sequences/batchDownloadErrorSequence';
import { batchDownloadReadySequence } from './sequences/batchDownloadReadySequence';
import { batchDownloadTrialSessionSequence } from './sequences/batchDownloadTrialSessionSequence';
import { blockCaseFromTrialSequence } from './sequences/blockCaseFromTrialSequence';
import { editRemoteStatusSequence } from './sequences/editRemoteStatusSequence';
import { broadcastLogoutSequence } from './sequences/broadcastLogoutSequence';
import { calculatePenaltiesSequence } from './sequences/calculatePenaltiesSequence';
import { canEditContactInformationSequence } from './sequences/canEditContactInformationSequence';
import { cancelAddDraftDocumentSequence } from './sequences/cancelAddDraftDocumentSequence';
import { cancelAddStatisticSequence } from './sequences/cancelAddStatisticSequence';
import { cancelAndNavigateToCorrespondenceSequence } from './sequences/cancelAndNavigateToCorrespondenceSequence';
import { cancelRemovePetitionerSequence } from './sequences/cancelRemovePetitionerSequence';
import { caseDetailPrimaryTabChangeSequence } from './sequences/caseDetailPrimaryTabChangeSequence';
import { cerebralBindSimpleSetStateSequence } from './sequences/cerebralBindSimpleSetStateSequence';
import { changeTabAndSetViewerDocumentToDisplaySequence } from './sequences/changeTabAndSetViewerDocumentToDisplaySequence';
import { checkForNegativeValueSequence } from './sequences/checkForNegativeValueSequence';
import { chooseModalWizardStepSequence } from './sequences/chooseModalWizardStepSequence';
import { chooseWizardStepSequence } from './sequences/chooseWizardStepSequence';
import { chooseWorkQueueSequence } from './sequences/chooseWorkQueueSequence';
import { clearAdvancedSearchFormSequence } from './sequences/clearAdvancedSearchFormSequence';
import { clearAlertSequence } from './sequences/clearAlertSequence';
import { clearDropDownMenuStateSequence } from './sequences/clearDropDownMenuStateSequence';
import { clearRemoteStatusSequence } from './sequences/clearRemoteStatusSequence';
import { clearExistingDocumentSequence } from './sequences/clearExistingDocumentSequence';
import { clearModalFormSequence } from './sequences/clearModalFormSequence';
import { clearModalSequence } from './sequences/clearModalSequence';
import { clearMotionOrderResponseFormSequence } from './sequences/MotionOrderResponse/clearMotionOrderResponseFormSequence';
import { clearDashboardCaseListPageSequence } from './sequences/clearDashboardCaseListPageSequence';
import { clearOpenClosedCasesCurrentPageSequence } from './sequences/clearOpenClosedCasesCurrentPageSequence';
import { clearOptionalCustomCaseReportFilterSequence } from './sequences/clearOptionalCustomCaseReportFilterSequence';
import { clearPdfPreviewUrlSequence } from './sequences/clearPdfPreviewUrlSequence';
import { clearPreferredTrialCitySequence } from './sequences/clearPreferredTrialCitySequence';
import { clearSelectedWorkItemsSequence } from './sequences/clearSelectedWorkItemsSequence';
import { cancelGrantDenyMotionSequence } from './sequences/GrantDenyMotion/cancelGrantDenyMotionSequence';
import { clearGrantDenyMotionFormSequence } from './sequences/GrantDenyMotion/clearGrantDenyMotionFormSequence';
import { clearStatusReportOrderFormSequence } from './sequences/StatusReportOrder/clearStatusReportOrderFormSequence';
import { addAdditionalOrderTextSequence } from './sequences/GrantDenyMotion/addAdditionalOrderTextSequence';
import { gotoGrantDenyMotionSequence } from './sequences/GrantDenyMotion/gotoGrantDenyMotionSequence';
import { grantDenyMotionPdfPreviewSequence } from './sequences/GrantDenyMotion/grantDenyMotionPdfPreviewSequence';
import { removeAdditionalOrderTextSequence } from './sequences/GrantDenyMotion/removeAdditionalOrderTextSequence';
import { submitGrantDenyMotionSequence } from './sequences/GrantDenyMotion/submitGrantDenyMotionSequence';
import { updateGrantDenyMotionFormValueSequence } from './sequences/GrantDenyMotion/updateGrantDenyMotionFormValueSequence';
import { validateGrantDenyMotionSequence } from './sequences/GrantDenyMotion/validateGrantDenyMotionSequence';
import { clearViewerDocumentToDisplaySequence } from './sequences/clearViewerDocumentToDisplaySequence';
import { cloneDeep } from 'lodash';
import { closeModalAndNavigateBackSequence } from './sequences/closeModalAndNavigateBackSequence';
import { closeModalAndNavigateSequence } from './sequences/closeModalAndNavigateSequence';
import { closeModalAndNavigateToMaintenanceSequence } from './sequences/closeModalAndNavigateToMaintenanceSequence';
import { closeModalAndRefetchCase } from './sequences/DocketEntry/closeModalAndRefetchCase';
import { closeModalAndReturnToCaseDetailDraftDocumentsSequence } from './sequences/closeModalAndReturnToCaseDetailDraftDocumentsSequence';
import { closeModalAndReturnToCaseDetailSequence } from './sequences/closeModalAndReturnToCaseDetailSequence';
import { closeModalAndReturnToDashboardSequence } from './sequences/closeModalAndReturnToDashboardSequence';
import { closeModalAndReturnToPractitionerDocumentsPageSequence } from './sequences/closeModalAndReturnToPractitionerDocumentsPageSequence';
import { closeModalAndReturnToTrialSessionsSequence } from './sequences/closeModalAndReturnToTrialSessionsSequence';
import { closeTrialSessionSequence } from './sequences/closeTrialSessionSequence';
import { closeVerifyEmailModalAndNavigateToMyAccountSequence } from './sequences/closeVerifyEmailModalAndNavigateToMyAccountSequence';
import { closeVerifyEmailModalAndNavigateToPractitionerDetailSequence } from './sequences/closeVerifyEmailModalAndNavigateToPractitionerDetailSequence';
import { completeDocketEntryQCAndSendMessageSequence } from './sequences/completeDocketEntryQCAndSendMessageSequence';
import { completeDocketEntryQCSequence } from './sequences/completeDocketEntryQCSequence';
import { completeDocumentSelectSequence } from './sequences/completeDocumentSelectSequence';
import { completeMessageSequence } from './sequences/completeMessageSequence';
import { completePrintPaperPetitionReceiptSequence } from './sequences/completePrintPaperPetitionReceiptSequence';
import { completeTrialSessionCalendarSequence } from '@web-client/presenter/sequences/completeTrialSessionCalendarSequence';
import { confirmSignUpSequence } from './sequences/Login/confirmSignUpSequence';
import { confirmWorkItemAlreadyCompleteSequence } from './sequences/confirmWorkItemAlreadyCompleteSequence';
import { consolidatedCaseCheckboxAllChangeSequence } from './sequences/consolidatedCaseCheckboxAllChangeSequence';
import { contactPrimaryCountryTypeChangeSequence } from './sequences/contactPrimaryCountryTypeChangeSequence';
import { convertHtml2PdfSequence } from './sequences/convertHtml2PdfSequence';
import { copyPrimaryContactSequence } from './sequences/copyPrimaryContactSequence';
import { countryTypeUserContactChangeSequence } from './sequences/countryTypeUserContactChangeSequence';
import { createCaseDeadlineSequence } from './sequences/createCaseDeadlineSequence';
import { createMessageSequence } from './sequences/createMessageSequence';
import { deleteCalendarNoteSequence } from './sequences/deleteCalendarNoteSequence';
import { deleteCaseDeadlineSequence } from './sequences/deleteCaseDeadlineSequence';
import { deleteCaseNoteSequence } from './sequences/deleteCaseNoteSequence';
import { deleteCorrespondenceDocumentSequence } from './sequences/deleteCorrespondenceDocumentSequence';
import { deleteDeficiencyStatisticsSequence } from './sequences/deleteDeficiencyStatisticsSequence';
import { deleteJudgesCaseNoteFromCaseDetailSequence } from './sequences/deleteJudgesCaseNoteFromCaseDetailSequence';
import { deleteOtherStatisticsSequence } from './sequences/deleteOtherStatisticsSequence';
import { deletePractitionerDocumentSequence } from './sequences/deletePractitionerDocumentSequence';
import { deleteTrialSessionSequence } from './sequences/deleteTrialSessionSequence';
import { deleteUploadedPdfSequence } from './sequences/deleteUploadedPdfSequence';
import { deleteUserCaseNoteFromWorkingCopySequence } from './sequences/deleteUserCaseNoteFromWorkingCopySequence';
import { deleteValidationErrorMessageSequence } from '@web-client/presenter/sequences/deleteValidationErrorMessageSequence';
import { deleteWorkingCopySessionNoteSequence } from './sequences/deleteWorkingCopySessionNoteSequence';
import { disengageAppMaintenanceSequence } from './sequences/disengageAppMaintenanceSequence';
import { dismissAddEditCaseWorksheetModalSequence } from '@web-client/presenter/sequences/dismissAddEditCaseWorksheetModalSequence';
import { dismissAlertSequence } from './sequences/dismissAlertSequence';
import { dismissModalSequence } from './sequences/dismissModalSequence';
import { dismissModalAndClearRedirectSequence } from './sequences/dismissModalAndClearRedirectSequence';
import { dismissThirtyDayTrialAlertSequence } from './sequences/dismissThirtyDayTrialAlertSequence';
import { displayProgressSpinnerSequence } from '@web-client/presenter/sequences/displayProgressSpinnerSequence';
import { handleEditedTrialSessionSequence } from '@web-client/presenter/sequences/handleEditedTrialSessionSequence';
import { downloadCsvFileSequence } from '@web-client/presenter/sequences/downloadCsvFileSequence';
import { downloadMinuteSheetFormPdfSequence } from './sequences/TrialSessionMinutes/downloadMinuteSheetFormPdfSequence';
import { editCorrespondenceDocumentSequence } from './sequences/editCorrespondenceDocumentSequence';
import { editUnsignedDraftDocumentSequence } from '@web-client/presenter/sequences/editUnsignedDraftDocumentSequence';
import { editUploadCourtIssuedDocumentSequence } from './sequences/editUploadCourtIssuedDocumentSequence';
import { exportCsvCustomCaseReportSequence } from '@web-client/presenter/sequences/exportCsvCustomCaseReportSequence';
import { exportPendingReportSequence } from '@web-client/presenter/sequences/exportPendingReportSequence';
import { exportTrialLocationToCsvSequence } from '@web-client/presenter/sequences/exportTrialLocationToCsvSequence';
import { fetchUserNotificationsSequence } from './sequences/fetchUserNotificationsSequence';
import { fileAndServeCourtIssuedDocumentFromDocketEntrySequence } from './sequences/fileAndServeCourtIssuedDocumentFromDocketEntrySequence';
import { filePetitionCompleteStep1Sequence } from './sequences/filePetitionCompleteStep1Sequence';
import { filePetitionCompleteStep2Sequence } from './sequences/filePetitionCompleteStep2Sequence';
import { filePetitionCompleteStep3Sequence } from './sequences/filePetitionCompleteStep3Sequence';
import { filePetitionCompleteStep4Sequence } from './sequences/filePetitionCompleteStep4Sequence';
import { filePetitionCompleteStep5Sequence } from './sequences/filePetitionCompleteStep5Sequence';
import { filePetitionCompleteStep6Sequence } from './sequences/filePetitionCompleteStep6Sequence';
import { filePetitionGoBackAStepSequence } from '@web-client/presenter/sequences/filePetitionGoBackAStepSequence';
import { filterCaseDeadlinesByJudgeSequence } from './sequences/filterCaseDeadlinesByJudgeSequence';
import { formCancelToggleCancelSequence } from './sequences/formCancelToggleCancelSequence';
import { formatAndUpdateDateFromDatePickerSequence } from './sequences/formatAndUpdateDateFromDatePickerSequence';
import { forwardMessageSequence } from './sequences/forwardMessageSequence';
import { gatewayTimeoutErrorSequence } from './sequences/gatewayTimeoutErrorSequence';
import { generateCaseCaptionSequence } from './sequences/generateCaseCaptionSequence';
import { generatePdfFromScanSessionSequence } from './sequences/generatePdfFromScanSessionSequence';
import { getBlockedCasesByTrialLocationSequence } from './sequences/getBlockedCasesByTrialLocationSequence';
import { getCaseInventoryReportSequence } from './sequences/getCaseInventoryReportSequence';
import { getCustomCaseReportSequence } from './sequences/getCustomCaseReportSequence';
import { getUsersInSectionSequence } from './sequences/getUsersInSectionSequence';
import { goToOrderResponseSequence } from './sequences/gotoOrderResponseSequence';
import { goToChangePasswordSequence } from '@web-client/presenter/sequences/Login/goToChangePasswordSequence';
import { goToCreatePetitionerAccountSequence } from '@web-client/presenter/sequences/Public/goToCreatePetitionerAccountSequence';
import { goToForgotPasswordSequence } from '@web-client/presenter/sequences/Login/goToForgotPasswordSequence';
import { goToTrialSessionMinutesSequence } from '@web-client/presenter/sequences/TrialSessionMinutes/goToTrialSessionMinutesSequence';
import { goToVerificationSentSequence } from '@web-client/presenter/sequences/goToVerificationSentSequence';
import { gotoAccessibilityStatementSequence } from './sequences/gotoAccessibilityStatementSequence';
import { gotoAddCourtIssuedDocketEntrySequence } from './sequences/gotoAddCourtIssuedDocketEntrySequence';
import { gotoAddDeficiencyStatisticsSequence } from './sequences/gotoAddDeficiencyStatisticsSequence';
import { gotoAddOtherStatisticsSequence } from './sequences/gotoAddOtherStatisticsSequence';
import { gotoAddPaperFilingSequence } from './sequences/gotoAddPaperFilingSequence';
import { gotoAddPetitionerToCaseSequence } from './sequences/gotoAddPetitionerToCaseSequence';
import { gotoAddTrialSessionSequence } from './sequences/gotoAddTrialSessionSequence';
import { gotoAdvancedSearchSequence } from './sequences/gotoAdvancedSearchSequence';
import { gotoBeforeStartCaseSequence } from './sequences/gotoBeforeStartCaseSequence';
import { gotoBeforeYouFileDocumentSequence } from './sequences/gotoBeforeYouFileDocumentSequence';
import { gotoBlockedCasesReportSequence } from './sequences/gotoBlockedCasesReportSequence';
import { gotoCaseAssociationRequestSequence } from './sequences/gotoCaseAssociationRequestSequence';
import { gotoCaseDeadlineReportSequence } from './sequences/gotoCaseDeadlineReportSequence';
import { gotoCaseDetailSequence } from './sequences/gotoCaseDetailSequence';
import { gotoCaseInventoryReportSequence } from './sequences/gotoCaseInventoryReportSequence';
import { gotoCaseSearchNoMatchesSequence } from './sequences/gotoCaseSearchNoMatchesSequence';
import { gotoChangeLoginAndServiceEmailSequence } from './sequences/gotoChangeLoginAndServiceEmailSequence';
import { gotoColdCaseReportSequence } from './sequences/gotoColdCaseReportSequence';
import { gotoCompleteDocketEntryQCSequence } from './sequences/gotoCompleteDocketEntryQCSequence';
import { gotoContactEditSequence } from './sequences/gotoContactEditSequence';
import { gotoContactSequence } from './sequences/gotoContactSequence';
import { gotoCreateOrderSequence } from './sequences/gotoCreateOrderSequence';
import { gotoCreatePractitionerUserSequence } from './sequences/gotoCreatePractitionerUserSequence';
import { gotoCustomCaseReportSequence } from './sequences/gotoCustomCaseReportSequence';
import { gotoDashboardSequence } from './sequences/gotoDashboardSequence';
import { gotoDocketClerkReportSequence } from './sequences/DocketClerkReport/gotoDocketClerkReportSequence';
import { gotoDocketEntryQcSequence } from './sequences/gotoDocketEntryQcSequence';
import { gotoEditCaseDetailsSequence } from './sequences/gotoEditCaseDetailsSequence';
import { gotoEditCorrespondenceDocumentSequence } from './sequences/gotoEditCorrespondenceDocumentSequence';
import { gotoEditCourtIssuedDocketEntrySequence } from './sequences/gotoEditCourtIssuedDocketEntrySequence';
import { gotoEditDeficiencyStatisticSequence } from './sequences/gotoEditDeficiencyStatisticSequence';
import { gotoEditDocketEntryMetaSequence } from './sequences/gotoEditDocketEntryMetaSequence';
import { gotoEditOrderSequence } from './sequences/gotoEditOrderSequence';
import { gotoEditOtherStatisticsSequence } from './sequences/gotoEditOtherStatisticsSequence';
import { gotoEditPaperFilingSequence } from './sequences/gotoEditPaperFilingSequence';
import { gotoEditPetitionerCounselSequence } from './sequences/gotoEditPetitionerCounselSequence';
import { gotoEditPetitionerInformationInternalSequence } from './sequences/gotoEditPetitionerInformationInternalSequence';
import { gotoEditPractitionerUserSequence } from './sequences/gotoEditPractitionerUserSequence';
import { gotoEditRespondentCounselSequence } from './sequences/gotoEditRespondentCounselSequence';
import { gotoEditTrialSessionSequence } from './sequences/gotoEditTrialSessionSequence';
import { gotoEditUploadCourtIssuedDocumentSequence } from './sequences/gotoEditUploadCourtIssuedDocumentSequence';
import { gotoFileDocumentSequence } from './sequences/gotoFileDocumentSequence';
import { gotoIdleLogoutSequence } from '@web-client/presenter/sequences/goToIdleLogoutSequence';
import { gotoJudgeActivityReportSequence } from './sequences/JudgeActivityReport/gotoJudgeActivityReportSequence';
import { gotoLoginSequence } from '@web-client/presenter/sequences/Login/gotoLoginSequence';
import { gotoMaintenanceSequence } from './sequences/gotoMaintenanceSequence';
import { gotoMessageDetailSequence } from './sequences/gotoMessageDetailSequence';
import { gotoMessagesSequence } from './sequences/gotoMessagesSequence';
import { gotoMyAccountSequence } from './sequences/gotoMyAccountSequence';
import { gotoPdfPreviewSequence } from './sequences/gotoPdfPreviewSequence';
import { gotoPendingReportSequence } from './sequences/gotoPendingReportSequence';
import { gotoPetitionFlowSequence } from '@web-client/presenter/sequences/gotoPetitionFlowSequence';
import { gotoPetitionQcSequence } from './sequences/gotoPetitionQcSequence';
import { gotoPractitionerAddDocumentSequence } from './sequences/gotoPractitionerAddDocumentSequence';
import { gotoPractitionerDetailSequence } from './sequences/gotoPractitionerDetailSequence';
import { gotoPractitionerDocumentationSequence } from './sequences/gotoPractitionerDocumentationSequence';
import { gotoPractitionerEditDocumentSequence } from './sequences/gotoPractitionerEditDocumentSequence';
import { gotoPrintPaperServiceSequence } from './sequences/gotoPrintPaperServiceSequence';
import { gotoPrintPaperTrialNoticesSequence } from '@web-client/presenter/sequences/gotoPrintPaperTrialNoticesSequence';
import { gotoPrintPractitionerCasesSequence } from './sequences/gotoPrintPractitionerCasesSequence';
import { gotoPrintableCaseConfirmationSequence } from './sequences/gotoPrintableCaseConfirmationSequence';
import { gotoPrintableCaseInventoryReportSequence } from './sequences/gotoPrintableCaseInventoryReportSequence';
import { gotoPrintableDocketRecordSequence } from './sequences/gotoPrintableDocketRecordSequence';
import { gotoPrintablePendingReportForCaseSequence } from './sequences/gotoPrintablePendingReportForCaseSequence';
import { gotoPrintablePendingReportSequence } from './sequences/gotoPrintablePendingReportSequence';
import { gotoPrintableTrialSessionWorkingCopySequence } from './sequences/gotoPrintableTrialSessionWorkingCopySequence';
import { gotoPrivacySequence } from './sequences/gotoPrivacySequence';
import { gotoReviewSavedPetitionSequence } from './sequences/gotoReviewSavedPetitionSequence';
import { gotoSignOrderSequence } from './sequences/gotoSignOrderSequence';
import { gotoStartCaseWizardSequence } from './sequences/gotoStartCaseWizardSequence';
import { gotoStatusReportOrderSequence } from './sequences/StatusReportOrder/gotoStatusReportOrderSequence';
import { gotoStyleGuideSequence } from './sequences/gotoStyleGuideSequence';
import { gotoTrialLocationSequence } from '@web-client/presenter/sequences/gotoTrialLocationSequence';
import { gotoTrialSessionDetailsSequence } from './sequences/gotoTrialSessionDetailsSequence';
import { gotoTrialSessionPlanningReportViewSequence } from '@web-client/presenter/sequences/gotoTrialSessionPlanningReportViewSequence';
import { gotoTrialSessionWorkingCopySequence } from './sequences/gotoTrialSessionWorkingCopySequence';
import { gotoTrialSessionsSequence } from './sequences/gotoTrialSessionsSequence';
import { gotoUploadCorrespondenceDocumentSequence } from './sequences/gotoUploadCorrespondenceDocumentSequence';
import { gotoUploadCourtIssuedDocumentSequence } from './sequences/gotoUploadCourtIssuedDocumentSequence';
import { gotoUserContactEditSequence } from './sequences/gotoUserContactEditSequence';
import { gotoWorkQueueSequence } from './sequences/gotoWorkQueueSequence';
import { gotoRecentFilingsSequence } from './sequences/gotoRecentFilingsSequence';
import { handleAppHasUpdatedSequence } from './sequences/handleAppHasUpdatedSequence';
import { initAppSequence } from '@web-client/presenter/sequences/Init/initAppSequence';
import { initialState } from '@web-client/presenter/state';
import { leaveCaseForLaterServiceSequence } from './sequences/leaveCaseForLaterServiceSequence';
import { loadDefaultDocketViewerDocumentToDisplaySequence } from './sequences/DocketEntry/loadDefaultDocketViewerDocumentToDisplaySequence';
import { loadDefaultDraftViewerDocumentToDisplaySequence } from './sequences/DocketEntry/loadDefaultDraftViewerDocumentToDisplaySequence';
import { loadDefaultViewerCorrespondenceSequence } from './sequences/loadDefaultViewerCorrespondenceSequence';
import { loadPdfForTabSequence } from './sequences/PDFPreviewTab/loadPdfForTabSequence';
import { loadRecentFilingsSequence } from './sequences/loadRecentFilingsSequence';
import { motionOrderResponsePdfPreviewSequence } from './sequences/MotionOrderResponse/motionOrderResponsePdfPreviewSequence';
import { navigateBackSequence } from './sequences/navigateBackSequence';
import { navigateToCaseDetailFromPaperServiceSequence } from './sequences/navigateToCaseDetailFromPaperServiceSequence';
import { navigateToCaseDetailSequence } from './sequences/navigateToCaseDetailSequence';
import { navigateToCaseDetailWithDraftDocumentSequence } from './sequences/navigateToCaseDetailWithDraftDocumentSequence';
import { navigateToCreatePetitionerAccountSequence } from '@web-client/presenter/sequences/navigateToCreatePetitionerAccountSequence';
import { navigateToEditOrderSequence } from './sequences/navigateToEditOrderSequence';
import { navigateToForgotPasswordSequence } from '@web-client/presenter/sequences/Login/navigateToForgotPasswordSequence';
import { navigateToLoginSequence } from '@web-client/presenter/sequences/Login/navigateToLoginSequence';
import { navigateToPathAndSetRedirectUrlSequence } from './sequences/navigateToPathAndSetRedirectUrlSequence';
import { navigateToPathSequence } from './sequences/navigateToPathSequence';
import { navigateToPrintPaperServiceSequence } from './sequences/navigateToPrintPaperServiceSequence';
import { navigateToPrintableCaseConfirmationSequence } from './sequences/navigateToPrintableCaseConfirmationSequence';
import { navigateToStatusReportOrderSequence } from './sequences/StatusReportOrder/navigateToStatusReportOrderSequence';
import { navigateToTrialSessionPlanningReportSequence } from '@web-client/presenter/sequences/navigateToTrialSessionPlanningReportViewSequence';
import { notFoundErrorSequence } from './sequences/notFoundErrorSequence';
import { noticeGenerationCompleteSequence } from './sequences/noticeGenerationCompleteSequence';
import { onPractitionerInformationTabSelectSequence } from './sequences/onPractitionerInformationTabSelectSequence';
import { openAddDocketNumbersModalSequence } from './sequences/openAddDocketNumbersModalSequence';
import { openAddEditCalendarNoteModalSequence } from './sequences/openAddEditCalendarNoteModalSequence';
import { openAddEditCaseNoteModalSequence } from './sequences/openAddEditCaseNoteModalSequence';
import { openAddEditCaseWorksheetModalSequence } from './sequences/openAddEditCaseWorksheetModalSequence';
import { openAddEditDocketEntryWorksheetModalSequence } from '@web-client/presenter/sequences/openAddEditDocketEntryWorksheetModalSequence';
import { openAddEditHearingNoteModalSequence } from './sequences/openAddEditHearingNoteModalSequence';
import { openAddEditSessionNoteModalSequence } from './sequences/openAddEditSessionNoteModalSequence';
import { openAddEditUserCaseNoteModalFromDetailSequence } from './sequences/openAddEditUserCaseNoteModalFromDetailSequence';
import { openAddEditUserCaseNoteModalFromListSequence } from './sequences/openAddEditUserCaseNoteModalFromListSequence';
import { openAddIrsPractitionerModalSequence } from './sequences/openAddIrsPractitionerModalSequence';
import { openAddPrivatePractitionerModalSequence } from './sequences/openAddPrivatePractitionerModalSequence';
import { openAddToTrialModalSequence } from './sequences/openAddToTrialModalSequence';
import { openAppMaintenanceModalSequence } from './sequences/openAppMaintenanceModalSequence';
import { openEditRemoteTrialModalSequence } from './sequences/openEditRemoteTrialModalSequence';
import { openAppUpdatedModalSequence } from './sequences/openAppUpdatedModalSequence';
import { openBlockFromTrialModalSequence } from './sequences/openBlockFromTrialModalSequence';
import { openEditRemoteStatusModalSequence } from './sequences/openEditRemoteStatusModalSequence';
import { openCancelDraftDocumentModalSequence } from './sequences/openCancelDraftDocumentModalSequence';
import { openCaseDocumentDownloadUrlSequence } from './sequences/openCaseDocumentDownloadUrlSequence';
import { openMessageAttachmentDocumentSequence } from './sequences/openMessageAttachmentDocumentSequence';
import { openCaseInNewTabSequence } from './sequences/openCaseInNewTabSequence';
import { openCaseInventoryReportModalSequence } from './sequences/openCaseInventoryReportModalSequence';
import { openChangeScannerSourceModalSequence } from './sequences/openChangeScannerSourceModalSequence';
import { openCleanModalSequence } from './sequences/openCleanModalSequence';
import { openCompleteAndSendMessageModalSequence } from './sequences/openCompleteAndSendMessageModalSequence';
import { openCompleteMessageModalSequence } from './sequences/openCompleteMessageModalSequence';
import { openConfirmDeleteBatchModalSequence } from './sequences/openConfirmDeleteBatchModalSequence';
import { openConfirmDeleteCorrespondenceModalSequence } from './sequences/openConfirmDeleteCorrespondenceModalSequence';
import { openConfirmDeleteDeficiencyStatisticsModalSequence } from './sequences/openConfirmDeleteDeficiencyStatisticsModalSequence';
import { openConfirmDeleteOtherStatisticsModalSequence } from './sequences/openConfirmDeleteOtherStatisticsModalSequence';
import { openConfirmDeletePDFModalSequence } from './sequences/openConfirmDeletePDFModalSequence';
import { openConfirmDeleteTrialSessionModalSequence } from './sequences/openConfirmDeleteTrialSessionModalSequence';
import { openConfirmEditModalSequence } from './sequences/openConfirmEditModalSequence';
import { openConfirmInitiateCourtIssuedFilingServiceModalSequence } from './sequences/openConfirmInitiateCourtIssuedFilingServiceModalSequence';
import { openConfirmModalSequence } from './sequences/openConfirmModalSequence';
import { openConfirmPaperServiceModalSequence } from './sequences/openConfirmPaperServiceModalSequence';
import { openConfirmRemoveCaseDetailPendingItemModalSequence } from './sequences/openConfirmRemoveCaseDetailPendingItemModalSequence';
import { openConfirmRemoveSignatureModalSequence } from './sequences/openConfirmRemoveSignatureModalSequence';
import { openConfirmReplacePetitionPdfSequence } from './sequences/openConfirmReplacePetitionPdfSequence';
import { openConfirmRescanBatchModalSequence } from './sequences/openConfirmRescanBatchModalSequence';
import { openConfirmServeCourtIssuedDocumentSequence } from './sequences/openConfirmServeCourtIssuedDocumentSequence';
import { openConfirmServePaperFiledDocumentSequence } from './sequences/openConfirmServePaperFiledDocumentSequence';
import { openConfirmServeToIrsModalSequence } from './sequences/openConfirmServeToIrsModalSequence';
import { openCreateCaseDeadlineModalSequence } from './sequences/openCreateCaseDeadlineModalSequence';
import { openCreateMessageModalSequence } from './sequences/openCreateMessageModalSequence';
import { openCreateOrderChooseTypeModalSequence } from './sequences/openCreateOrderChooseTypeModalSequence';
import { openCreateTermModalSequence } from '@web-client/presenter/sequences/TrialSessions/openCreateTermModalSequence';
import { openDeleteCaseDeadlineModalSequence } from './sequences/openDeleteCaseDeadlineModalSequence';
import { openDeleteCaseNoteConfirmModalSequence } from './sequences/openDeleteCaseNoteConfirmModalSequence';
import { openDeletePractitionerDocumentConfirmModalSequence } from './sequences/openDeletePractitionerDocumentConfirmModalSequence';
import { openDeleteSessionNoteConfirmModalSequence } from './sequences/openDeleteSessionNoteConfirmModalSequence';
import { openDeleteUserCaseNoteConfirmModalSequence } from './sequences/openDeleteUserCaseNoteConfirmModalSequence';
import { openDownloadDocketEntriesModalSequence } from '@web-client/presenter/sequences/openDownloadDocketEntriesModalSequence';
import { openEditCaseDeadlineModalSequence } from './sequences/openEditCaseDeadlineModalSequence';
import { openEditContactInformationModalSequence } from './sequences/openEditContactInformationModalSequence';
import { openEditOrderTitleModalSequence } from './sequences/openEditOrderTitleModalSequence';
import { openForwardMessageModalSequence } from './sequences/openForwardMessageModalSequence';
import { openGainElectronicAccessToCaseModalSequence } from './sequences/openGainElectronicAccessToCaseModalSequence';
import { openItemizedPenaltiesModalSequence } from './sequences/openItemizedPenaltiesModalSequence';
import { openPractitionerDocumentDownloadUrlSequence } from './sequences/openPractitionerDocumentDownloadUrlSequence';
import { openPrintGeneratedPaperServiceSequence } from '@web-client/presenter/sequences/openPrintGeneratedPaperServiceSequence';
import { openPrintableTrialSessionWorkingCopyModalSequence } from './sequences/openPrintableTrialSessionWorkingCopyModalSequence';
import { openRemoveFromTrialSessionModalSequence } from './sequences/openRemoveFromTrialSessionModalSequence';
import { openRemovePetitionerCounselModalSequence } from './sequences/openRemovePetitionerCounselModalSequence';
import { openRemovePetitionerModalSequence } from './sequences/openRemovePetitionerModalSequence';
import { openRemoveRespondentCounselModalSequence } from './sequences/openRemoveRespondentCounselModalSequence';
import { openReplyToMessageModalSequence } from './sequences/openReplyToMessageModalSequence';
import { openSealAddressModalSequence } from './sequences/openSealAddressModalSequence';
import { openNewMinuteSheetModalSequence } from './sequences/openNewMinuteSheetModalSequence';
import { searchNewMinuteSheetCaseSequence } from './sequences/searchNewMinuteSheetCaseSequence';
import { openSealDocketEntryModalSequence } from './sequences/openSealDocketEntryModalSequence';
import { openSelectedTrialSessionPaperServicePdfSequence } from '@web-client/presenter/sequences/openSelectedTrialSessionPaperServicePdfSequence';
import { openSetCalendarModalSequence } from './sequences/openSetCalendarModalSequence';
import { openSetForHearingModalSequence } from './sequences/openSetForHearingModalSequence';
import { openStrikeDocketEntryModalSequence } from './sequences/openStrikeDocketEntryModalSequence';
import { openTrialSessionPlanningModalSequence } from './sequences/openTrialSessionPlanningModalSequence';
import { openUnblockFromTrialModalSequence } from './sequences/openUnblockFromTrialModalSequence';
import { openUnsealDocketEntryModalSequence } from './sequences/openUnsealDocketEntryModalSequence';
import { openUpdateCaseModalSequence } from './sequences/openUpdateCaseModalSequence';
import { paperServiceCompleteSequence } from './sequences/paperServiceCompleteSequence';
import { petitionGenerationLiveValidationSequence } from '@web-client/presenter/sequences/petitionGenerationLiveValidationSequence';
import { printPaperServiceForTrialCompleteSequence } from './sequences/printPaperServiceForTrialCompleteSequence';
import { printTrialCalendarSequence } from './sequences/printTrialCalendarSequence';
import { printPublicSessionCopySequence } from './sequences/printPublicSessionCopySequence';
import { redirectToDashboardSequence } from './sequences/redirectToDashboardSequence';
import { refreshPdfSequence } from './sequences/refreshPdfSequence';
import { refreshStatisticsSequence } from './sequences/refreshStatisticsSequence';
import { removeBatchSequence } from './sequences/removeBatchSequence';
import { removeCaseDetailPendingItemSequence } from './sequences/removeCaseDetailPendingItemSequence';
import { removeCaseFromTrialSequence } from './sequences/removeCaseFromTrialSequence';
import { removeFactOrReasonSequence } from '@web-client/presenter/sequences/removeFactOrReasonSequence';
import { removeIrsNoticeFromFormSequence } from '@web-client/presenter/sequences/removeIrsNoticeFromFormSequence';
import { removeMinuteSheetFormRowSequence } from './sequences/TrialSessionMinutes/removeMinuteSheetFormRowSequence';
import { removePetitionForReplacementSequence } from './sequences/removePetitionForReplacementSequence';
import { removePetitionerAndUpdateCaptionSequence } from './sequences/removePetitionerAndUpdateCaptionSequence';
import { removePetitionerCounselFromCaseSequence } from './sequences/removePetitionerCounselFromCaseSequence';
import { removeRespondentCounselFromCaseSequence } from './sequences/removeRespondentCounselFromCaseSequence';
import { removeScannedPdfSequence } from './sequences/removeScannedPdfSequence';
import { removeSecondarySupportingDocumentSequence } from './sequences/removeSecondarySupportingDocumentSequence';
import { removeSignatureSequence } from './sequences/removeSignatureSequence';
import { removeSupportingDocumentSequence } from './sequences/removeSupportingDocumentSequence';
import { replyToMessageSequence } from './sequences/replyToMessageSequence';
import { rescanBatchSequence } from './sequences/rescanBatchSequence';
import { resendVerifyPendingUserEmailSequence } from '@web-client/presenter/sequences/resendVerifyPendingUserEmailSequence';
import { resetCaseMenuSequence } from './sequences/resetCaseMenuSequence';
import { resetHeaderAccordionsSequence } from './sequences/resetHeaderAccordionsSequence';
import { resetPasswordSequence } from '@web-client/presenter/sequences/Login/resetPasswordSequence';
import { resetSecondaryAddressSequence } from './sequences/resetSecondaryAddressSequence';
import { resetTrialSessionsFiltersSequence } from '@web-client/presenter/sequences/resetTrialSessionsFiltersSequence';
import { reviewCaseAssociationRequestSequence } from './sequences/reviewCaseAssociationRequestSequence';
import { reviewExternalDocumentInformationSequence } from './sequences/reviewExternalDocumentInformationSequence';
import { runDocketClerkReportSequence } from './sequences/DocketClerkReport/runDocketClerkReportSequence';
import { runTrialSessionPlanningReportSequence } from './sequences/runTrialSessionPlanningReportSequence';
import { saveCourtIssuedDocketEntrySequence } from './sequences/saveCourtIssuedDocketEntrySequence';
import { saveDocketEntryForLaterCompleteSequence } from './sequences/saveDocketEntryForLaterCompleteSequence';
import { saveDocumentSigningSequence } from './sequences/saveDocumentSigningSequence';
import { saveSavedCaseForLaterSequence } from './sequences/saveSavedCaseForLaterSequence';
import { scannerStartupSequence } from './sequences/scannerStartupSequence';
import { sealAddressSequence } from './sequences/sealAddressSequence';
import { sealCaseSequence } from './sequences/sealCaseSequence';
import { sealDocketEntrySequence } from './sequences/sealDocketEntrySequence';
import { selectAssigneeSequence } from './sequences/selectAssigneeSequence';
import { selectDateRangeFromCalendarSequence } from './sequences/selectDateRangeFromCalendarSequence';
import { selectDocumentForPreviewSequence } from './sequences/selectDocumentForPreviewSequence';
import { selectDocumentForScanSequence } from './sequences/selectDocumentForScanSequence';
import { selectScannerSequence } from './sequences/selectScannerSequence';
import { selectWorkItemSequence } from './sequences/selectWorkItemSequence';
import { serveCaseToIrsSequence } from './sequences/serveCaseToIrsSequence';
import { serveCourtIssuedDocumentSequence } from './sequences/serveCourtIssuedDocumentSequence';
import { serveDocumentCompleteSequence } from './sequences/serveDocumentCompleteSequence';
import { serveDocumentErrorSequence } from './sequences/serveDocumentErrorSequence';
import { servePaperFiledDocumentSequence } from './sequences/servePaperFiledDocumentSequence';
import { serveThirtyDayNoticeOfTrialSequence } from './sequences/serveThirtyDayNoticeOfTrialSequence';
import { serveToIrsCompleteSequence } from './sequences/serveToIrsCompleteSequence';
import { serveToIrsDuplicateErrorSequence } from './sequences/serveToIrsDuplicateErrorSequence';
import { serveToIrsErrorSequence } from './sequences/serveToIrsErrorSequence';
import { setBlockedCaseReportProcedureTypeSequence } from '@web-client/presenter/sequences/Reports/BlockedCases/setBlockedCaseReportProcedureTypeSequence';
import { setCaseDetailPageTabSequence } from './sequences/setCaseDetailPageTabSequence';
import { setCaseDetailPrimaryTabSequence } from './sequences/setCaseDetailPrimaryTabSequence';
import { setCaseTypeToDisplaySequence } from './sequences/setCaseTypeToDisplaySequence';
import { setCurrentPageErrorSequence } from './sequences/setCurrentPageErrorSequence';
import { setCurrentPageIndexSequence } from './sequences/setCurrentPageIndexSequence';
import { setCurrentPaginationPageSequence } from './sequences/setCurrentPaginationPageSequence';
import { setCurrentTabSequence } from '@web-client/presenter/sequences/setCurrentTabSequence';
import { setCustomCaseReportFiltersSequence } from './sequences/setCustomCaseReportFiltersSequence';
import { setDocketClerkReportMessagesTableSortSequence } from './sequences/DocketClerkReport/setDocketClerkReportMessagesTableSortSequence';
import { setDocumentForPreviewSequence } from './sequences/setDocumentForPreviewSequence';
import { setDocumentForUploadSequence } from './sequences/setDocumentForUploadSequence';
import { setDocumentUploadModeSequence } from './sequences/setDocumentUploadModeSequence';
import { setForHearingSequence } from './sequences/setForHearingSequence';
import { setHasIrsNoticeSequence } from '@web-client/presenter/sequences/setHasIrsNoticeSequence';
import { setIrsNoticeFalseSequence } from './sequences/setIrsNoticeFalseSequence';
import { setIsLoadingSequence } from '@web-client/presenter/sequences/setIsLoadingSequence';
import { setIsNotLoadingSequence } from '@web-client/presenter/sequences/setIsNotLoadingSequence';
import { setJudgeActivityReportFiltersSequence } from './sequences/setJudgeActivityReportFiltersSequence';
import { setMessageDetailViewerDocumentToDisplaySequence } from './sequences/setMessageDetailViewerDocumentToDisplaySequence';
import { setPDFPageForSigningSequence } from './sequences/setPDFPageForSigningSequence';
import { setPDFSignatureDataSequence } from './sequences/setPDFSignatureDataSequence';
import { setPdfPreviewUrlSequence } from './sequences/setPdfPreviewUrlSequence';
import { setPendingReportSelectedJudgeSequence } from './sequences/Pending/setPendingReportSelectedJudgeSequence';
import { setPetitionTypeSequence } from '@web-client/presenter/sequences/setPetitionTypeSequence';
import { setPractitionerClosedCasesPageSequence } from '@web-client/presenter/sequences/setPractitionerClosedCasesPageSequence';
import { setPractitionerOpenCasesPageSequence } from '@web-client/presenter/sequences/setPractitionerOpenCasesPageSequence';
import { setSelectedAddressOnFormSequence } from './sequences/setSelectedAddressOnFormSequence';
import { setSelectedBatchIndexSequence } from './sequences/setSelectedBatchIndexSequence';
import { setSelectedDocumentsForDownloadSequence } from './sequences/setSelectedDocumentsForDownloadSequence';
import { setSelectedMessagesSequence } from './sequences/setSelectedMessagesSequence';
import { setTrialSessionCalendarErrorSequence } from '@web-client/presenter/sequences/setTrialSessionCalendarErrorSequence';
import { setTrialSessionCalendarSequence } from './sequences/setTrialSessionCalendarSequence';
import { setTrialSessionsFiltersSequence } from '@web-client/presenter/sequences/setTrialSessionsFiltersSequence';
import { setViewerCorrespondenceToDisplaySequence } from './sequences/setViewerCorrespondenceToDisplaySequence';
import { setViewerDocumentToDisplaySequence } from './sequences/setViewerDocumentToDisplaySequence';
import { setViewerDraftDocumentToDisplaySequence } from './sequences/setViewerDraftDocumentToDisplaySequence';
import { setRecentFilingsTableSortSequence } from './sequences/setRecentFilingsTableSortSequence';
import { showCalculatePenaltiesModalSequence } from './sequences/showCalculatePenaltiesModalSequence';
import { showDocketRecordDetailModalSequence } from './sequences/showDocketRecordDetailModalSequence';
import { showFileUploadErrorModalSequence } from '@web-client/presenter/sequences/showFileUploadErrorModalSequence';
import { validateFileSequence } from './sequences/validateFileSequence';
import { showGenerateNoticesProgressSequence } from './sequences/showGenerateNoticesProgressSequence';
import { showMoreClosedCasesSequence } from './sequences/showMoreClosedCasesSequence';
import { showMoreOpenCasesSequence } from './sequences/showMoreOpenCasesSequence';
import { showPaperServiceProgressSequence } from './sequences/showPaperServiceProgressSequence';
import { showThirtyDayNoticeModalSequence } from './sequences/showThirtyDayNoticeModalSequence';
import { showViewPetitionerCounselModalSequence } from './sequences/showViewPetitionerCounselModalSequence';

import { signOutSequence } from './sequences/signOutSequence';
import { signOutUserInitiatedSequence } from './sequences/signOutUserInitiatedSequence';
import { skipSigningOrderSequence } from './sequences/skipSigningOrderSequence';
import { sortTableSequence } from './sequences/sortTableSequence';
import { startRefreshIntervalSequence } from './sequences/startRefreshIntervalSequence';
import { startScanSequence } from './sequences/startScanSequence';
import { statusReportOrderPdfPreviewSequence } from './sequences/StatusReportOrder/statusReportOrderPdfPreviewSequence';
import { strikeDocketEntrySequence } from './sequences/strikeDocketEntrySequence';
import { submitAddConsolidatedCaseSequence } from './sequences/submitAddConsolidatedCaseSequence';
import { submitAddDeficiencyStatisticsSequence } from './sequences/submitAddDeficiencyStatisticsSequence';
import { submitAddOtherStatisticsSequence } from './sequences/submitAddOtherStatisticsSequence';
import { submitAddPetitionerSequence } from './sequences/submitAddPetitionerSequence';
import { submitAddPractitionerDocumentSequence } from './sequences/submitAddPractitionerDocumentSequence';
import { submitAddPractitionerSequence } from './sequences/submitAddPractitionerSequence';
import { submitCaseAdvancedSearchSequence } from './sequences/submitCaseAdvancedSearchSequence';
import { submitCaseAssociationRequestSequence } from './sequences/submitCaseAssociationRequestSequence';
import { submitCaseDocketNumberSearchSequence } from './sequences/submitCaseDocketNumberSearchSequence';
import { submitCaseInventoryReportModalSequence } from './sequences/submitCaseInventoryReportModalSequence';
import { submitCaseSearchForConsolidationSequence } from './sequences/submitCaseSearchForConsolidationSequence';
import { submitCaseSearchSequence } from './sequences/submitCaseSearchSequence';
import { submitChangeLoginAndServiceEmailSequence } from './sequences/submitChangeLoginAndServiceEmailSequence';
import { submitChangePasswordSequence } from '@web-client/presenter/sequences/Login/submitChangePasswordSequence';
import { submitCourtIssuedDocketEntrySequence } from './sequences/submitCourtIssuedDocketEntrySequence';
import { submitCourtIssuedOrderSequence } from './sequences/submitCourtIssuedOrderSequence';
import { submitCreateOrderModalSequence } from './sequences/submitCreateOrderModalSequence';
import { submitCreatePetitionerAccountFormSequence } from '@web-client/presenter/sequences/submitCreatePetitionerAccountFormSequence';
import { submitCreateTermFormSequence } from '@web-client/presenter/sequences/TrialSessions/submitCreateTermFormSequence';
import { submitEditContactInModalSequence } from './sequences/submitEditContactInModalSequence';
import { submitEditContactSequence } from './sequences/submitEditContactSequence';
import { submitEditDeficiencyStatisticSequence } from './sequences/submitEditDeficiencyStatisticSequence';
import { submitEditDocketEntryMetaSequence } from './sequences/submitEditDocketEntryMetaSequence';
import { submitEditOrderTitleModalSequence } from './sequences/submitEditOrderTitleModalSequence';
import { submitEditOtherStatisticsSequence } from './sequences/submitEditOtherStatisticsSequence';
import { submitEditPetitionerCounselSequence } from './sequences/submitEditPetitionerCounselSequence';
import { submitEditPetitionerSequence } from './sequences/submitEditPetitionerSequence';
import { submitEditPractitionerDocumentSequence } from './sequences/submitEditPractitionerDocumentSequence';
import { submitEditRespondentCounselSequence } from './sequences/submitEditRespondentCounselSequence';
import { submitExternalDocumentSequence } from './sequences/submitExternalDocumentSequence';
import { submitForgotPasswordSequence } from '@web-client/presenter/sequences/Login/submitForgotPasswordSequence';
import { submitJudgeActivityReportSequence } from './sequences/JudgeActivityReport/submitJudgeActivityReportSequence';
import { submitJudgeActivityStatisticsReportSequence } from './sequences/JudgeActivityReport/submitJudgeActivityStatisticsReportSequence';
import { submitLoginSequence } from '@web-client/presenter/sequences/Login/submitLoginSequence';
import { submitOpinionAdvancedSearchSequence } from './sequences/submitOpinionAdvancedSearchSequence';
import { submitOrderAdvancedSearchSequence } from './sequences/submitOrderAdvancedSearchSequence';
import { submitMotionOrderResponseSequence } from './sequences/MotionOrderResponse/submitMotionOrderResponseSequence';
import { submitNewMinuteSheetSequence } from './sequences/submitNewMinuteSheetSequence';
import { submitPaperFilingSequence } from './sequences/submitPaperFilingSequence';
import { submitPetitionFromPaperSequence } from './sequences/submitPetitionFromPaperSequence';
import { submitPractitionerBarNumberSearchSequence } from './sequences/submitPractitionerBarNumberSearchSequence';
import { submitPractitionerNameSearchSequence } from './sequences/submitPractitionerNameSearchSequence';
import { submitRemoveConsolidatedCasesSequence } from './sequences/submitRemoveConsolidatedCasesSequence';
import { submitStatusReportOrderSequence } from './sequences/StatusReportOrder/submitStatusReportOrderSequence';
import { submitTrialSessionSequence } from './sequences/submitTrialSessionSequence';
import { submitUpdateAddDocketNumbersToOrderSequence } from './sequences/submitUpdateAddDocketNumbersToOrderSequence';
import { submitUpdateCaseModalSequence } from './sequences/submitUpdateCaseModalSequence';
import { submitUpdatePetitionerInformationFromModalSequence } from './sequences/submitUpdatePetitionerInformationFromModalSequence';
import { submitUpdatePractitionerUserSequence } from './sequences/submitUpdatePractitionerUserSequence';
import { submitUpdateUserContactInformationSequence } from './sequences/submitUpdateUserContactInformationSequence';
import { thirtyDayNoticePaperServiceCompleteSequence } from './sequences/thirtyDayNoticePaperServiceCompleteSequence';
import { toggleAllWorkItemCheckboxChangeSequence } from './sequences/toggleAllWorkItemCheckboxChangeSequence';
import { toggleBetaBarSequence } from './sequences/toggleBetaBarSequence';
import { toggleMenuSequence } from './sequences/toggleMenuSequence';
import { toggleMenuStateSequence } from './sequences/toggleMenuStateSequence';
import { toggleMobileDocketSortSequence } from './sequences/toggleMobileDocketSortSequence';
import { toggleMobileMenuSequence } from './sequences/toggleMobileMenuSequence';
import { toggleShowPasswordSequence } from './sequences/toggleShowPasswordSequence';
import { toggleUsaBannerDetailsSequence } from './sequences/toggleUsaBannerDetailsSequence';
import { toggleUseContactPrimaryAddressSequence } from './sequences/toggleUseContactPrimaryAddressSequence';
import { toggleUseExistingAddressSequence } from './sequences/toggleUseExistingAddressSequence';
import { toggleWorkingCopySortSequence } from './sequences/toggleWorkingCopySortSequence';
import { unauthorizedErrorSequence } from './sequences/unauthorizedErrorSequence';
import { unblockCaseFromTrialSequence } from './sequences/unblockCaseFromTrialSequence';
import { unidentifiedUserErrorSequence } from './sequences/unidentifiedUserErrorSequence';
import { unsealAddressSequence } from './sequences/unsealAddressSequence';
import { unsealCaseSequence } from './sequences/unsealCaseSequence';
import { unsealDocketEntrySequence } from './sequences/unsealDocketEntrySequence';
import { updateAddDeficiencyFormValueSequence } from './sequences/updateAddDeficiencyFormValueSequence';
import { updateAdvancedOpinionSearchFormValueSequence } from './sequences/updateAdvancedOpinionSearchFormValueSequence';
import { updateAdvancedOrderSearchFormValueSequence } from './sequences/updateAdvancedOrderSearchFormValueSequence';
import { updateAdvancedSearchFormValueSequence } from './sequences/updateAdvancedSearchFormValueSequence';
import { updateAuthenticationFormValueSequence } from '@web-client/presenter/sequences/Login/updateAuthenticationFormValueSequence';
import { updateBatchDownloadProgressSequence } from './sequences/updateBatchDownloadProgressSequence';
import { updateCalendarNoteSequence } from './sequences/updateCalendarNoteSequence';
import { updateCaseAdvancedSearchByNameFormValueSequence } from './sequences/updateCaseAdvancedSearchByNameFormValueSequence';
import { updateCaseAssociationFormValueSequence } from './sequences/updateCaseAssociationFormValueSequence';
import { updateCaseCheckboxSequence } from './sequences/updateCaseCheckboxSequence';
import { updateCaseDeadlineSequence } from './sequences/updateCaseDeadlineSequence';
import { updateCaseDeadlineReportPageSequence } from './sequences/updateCaseDeadlineReportPageSequence';
import { updateCaseDetailsSequence } from './sequences/updateCaseDetailsSequence';
import { updateCaseNoteSequence } from './sequences/updateCaseNoteSequence';
import { updateCasePartyTypeSequence } from './sequences/updateCasePartyTypeSequence';
import { updateCaseWorksheetSequence } from './sequences/updateCaseWorksheetSequence';
import { updateChambersInCreateMessageModalSequence } from './sequences/updateChambersInCreateMessageModalSequence';
import { updateCourtIssuedDocketEntryFormValueSequence } from './sequences/updateCourtIssuedDocketEntryFormValueSequence';
import { updateCourtIssuedDocketEntryTitleSequence } from '@web-client/presenter/sequences/updateCourtIssuedDocketEntryTitleSequence';
import { updateCreateOrderModalFormValueSequence } from './sequences/updateCreateOrderModalFormValueSequence';
import { updateDateRangeForDeadlinesSequence } from './sequences/updateDateRangeForDeadlinesSequence';
import { updateDocketEntryFormValueSequence } from './sequences/updateDocketEntryFormValueSequence';
import { updateDocketEntryMetaDocumentFormValueSequence } from './sequences/updateDocketEntryMetaDocumentFormValueSequence';
import { updateDocketEntryWorksheetSequence } from '@web-client/presenter/sequences/updateDocketEntryWorksheetSequence';
import { updateDocketNumberSearchFormSequence } from './sequences/updateDocketNumberSearchFormSequence';
import { updateFileDocumentWizardFormValueSequence } from './sequences/updateFileDocumentWizardFormValueSequence';
import { updateFilePetitionSequence } from './sequences/updateFilePetitionSequence';
import { updateFilingTypeSequence } from './sequences/updateFilingTypeSequence';
import { updateFormValueAndCaseCaptionSequence } from './sequences/updateFormValueAndCaseCaptionSequence';
import { updateFormValueAndSecondaryContactInfoSequence } from './sequences/updateFormValueAndSecondaryContactInfoSequence';
import { updateFormValueCountryTypeSequence } from '@web-client/presenter/sequences/updateFormValueCountryTypeSequence';
import { updateFormValueSequence } from './sequences/updateFormValueSequence';
import { updateFormValueUpdatedSequence } from '@web-client/presenter/sequences/updateFormValueUpdatedSequence';
import { updateGenerateNoticesProgressSequence } from './sequences/updateGenerateNoticesProgressSequence';
import { updateHearingNoteSequence } from './sequences/updateHearingNoteSequence';
import { updateIrsNoticeIndexPropertySequence } from './sequences/updateIrsNoticeIndexPropertySequence';
import { updateJudgesCaseNoteOnCaseDetailSequence } from './sequences/updateJudgesCaseNoteOnCaseDetailSequence';
import { updateMessageFilterSequence } from '@web-client/presenter/sequences/updateMessageFilterSequence';
import { updateMessageModalAttachmentsSequence } from './sequences/updateMessageModalAttachmentsSequence';
import { updateModalFormValueSequence } from './sequences/updateModalFormValueSequence';
import { updateModalValueSequence } from './sequences/updateModalValueSequence';
import { updateOrderForDesignatingPlaceOfTrialSequence } from './sequences/updateOrderForDesignatingPlaceOfTrialSequence';
import { updatePaperServiceProgressSequence } from './sequences/updatePaperServiceProgressSequence';
import { updatePartyViewTabSequence } from './sequences/updatePartyViewTabSequence';
import { updatePetitionPaymentFormValueSequence } from './sequences/updatePetitionPaymentFormValueSequence';
import { updateQcCompleteForTrialSequence } from './sequences/updateQcCompleteForTrialSequence';
import { updateScreenMetadataSequence } from './sequences/updateScreenMetadataSequence';
import { updateSearchTermSequence } from './sequences/updateSearchTermSequence';
import { updateSectionInCreateMessageModalSequence } from './sequences/updateSectionInCreateMessageModalSequence';
import { updateSessionMetadataSequence } from './sequences/updateSessionMetadataSequence';
import { updateStartCaseInternalPartyTypeSequence } from './sequences/updateStartCaseInternalPartyTypeSequence';
import { updateStatisticsFormValueSequence } from './sequences/updateStatisticsFormValueSequence';
import { updateStatusReportOrderFormValueSequence } from './sequences/StatusReportOrder/updateStatusReportOrderFormValueSequence';
import { updateStepIndicatorSequence } from '@web-client/presenter/sequences/updateStepIndicatorSequence';
import { updateTrialSessionCompleteSequence } from './sequences/updateTrialSessionCompleteSequence';
import { updateTrialSessionFormDataSequence } from './sequences/updateTrialSessionFormDataSequence';
import { updateTrialSessionDateSequence } from './sequences/updateTrialSessionDateSequence';
import { updateTrialSessionMinutesFormSequence } from '@web-client/presenter/sequences/TrialSessionMinutes/updateTrialSessionMinutesFormSequence';
import { updateTrialSessionSequence } from './sequences/updateTrialSessionSequence';
import { updateUserCaseNoteOnWorkingCopySequence } from './sequences/updateUserCaseNoteOnWorkingCopySequence';
import { updateWorkingCopySessionNoteSequence } from './sequences/updateWorkingCopySessionNoteSequence';
import { uploadCorrespondenceDocumentSequence } from './sequences/uploadCorrespondenceDocumentSequence';
import { uploadCourtIssuedDocumentSequence } from './sequences/uploadCourtIssuedDocumentSequence';
import { userContactUpdateCompleteSequence } from './sequences/userContactUpdateCompleteSequence';
import { userContactUpdateErrorSequence } from './sequences/userContactUpdateErrorSequence';
import { userContactUpdateInitialUpdateCompleteSequence } from './sequences/userContactUpdateInitialUpdateCompleteSequence';
import { userContactUpdateProgressSequence } from './sequences/userContactUpdateProgressSequence';
import { validateAddDeficiencyStatisticsSequence } from './sequences/validateAddDeficiencyStatisticsSequence';
import { validateAddIrsPractitionerSequence } from './sequences/CaseAssociation/validateAddIrsPractitionerSequence';
import { validateAddPetitionerSequence } from './sequences/validateAddPetitionerSequence';
import { validateAddPractitionerDocumentSequence } from './sequences/validateAddPractitionerDocumentSequence';
import { validateAddPractitionerSequence } from './sequences/validateAddPractitionerSequence';
import { validateAddPrivatePractitionerSequence } from './sequences/CaseAssociation/validateAddPrivatePractitionerSequence';
import { validateAddToTrialSessionSequence } from './sequences/validateAddToTrialSessionSequence';
import { validateBlockFromTrialSequence } from './sequences/validateBlockFromTrialSequence';
import { validateEditRemoteStatusSequence } from './sequences/validateEditRemoteStatusSequence';
import { validateCaseAdvancedSearchFormSequence } from './sequences/validateCaseAdvancedSearchFormSequence';
import { validateCaseAssociationRequestSequence } from './sequences/validateCaseAssociationRequestSequence';
import { validateCaseDeadlineSequence } from './sequences/validateCaseDeadlineSequence';
import { validateCaseDetailSequence } from './sequences/validateCaseDetailSequence';
import { validateCaseDetailsSequence } from './sequences/validateCaseDetailsSequence';
import { validateCaseDocketNumberSearchFormSequence } from './sequences/validateCaseDocketNumberSearchFormSequence';
import { validateCaseInventoryReportModalSequence } from './sequences/validateCaseInventoryReportModalSequence';
import { validateCaseWorksheetSequence } from '@web-client/presenter/sequences/validateCaseWorksheetSequence';
import { validateChangeLoginAndServiceEmailSequence } from './sequences/validateChangeLoginAndServiceEmailSequence';
import { validateCourtIssuedDocketEntrySequence } from './sequences/validateCourtIssuedDocketEntrySequence';
import { validateCourtOrderSequence } from './sequences/validateCourtOrderSequence';
import { validateCreateMessageInModalSequence } from './sequences/validateCreateMessageInModalSequence';
import { validateCustomCaseReportSequence } from '@web-client/presenter/sequences/validateCustomCaseReportSequence';
import { validateDocketEntrySequence } from './sequences/validateDocketEntrySequence';
import { validateDocketEntryWorksheetSequence } from '@web-client/presenter/sequences/validateDocketEntryWorksheetSequence';
import { validateDocumentSequence } from './sequences/validateDocumentSequence';
import { validateNewMinuteSheetModalSequence } from './sequences/validateNewMinuteSheetModalSequence';
import { validateEditPetitionerCounselSequence } from './sequences/CaseAssociation/validateEditPetitionerCounselSequence';
import { validateEditRemoteTrialModalSequence } from './sequences/validateEditRemoteTrialModalSequence';
import { validateEditRespondentCounselSequence } from './sequences/CaseAssociation/validateEditRespondentCounselSequence';
import { validateExternalDocumentInformationSequence } from './sequences/validateExternalDocumentInformationSequence';
import { validateFilePetitionStep2Sequence } from '@web-client/presenter/sequences/validateFilePetitionStep2Sequence';
import { validateFilePetitionStep5Sequence } from '@web-client/presenter/sequences/validateFilePetitionStep5Sequence';
import { validateMotionOrderResponseSequence } from './sequences/MotionOrderResponse/validateMotionOrderResponseSequence';
import { validateNoteSequence } from './sequences/validateNoteSequence';
import { validateOpinionSearchSequence } from './sequences/validateOpinionSearchSequence';
import { validateOrderSearchSequence } from './sequences/validateOrderSearchSequence';
import { validateOrderWithoutBodySequence } from './sequences/validateOrderWithoutBodySequence';
import { validatePetitionFromPaperSequence } from './sequences/validatePetitionFromPaperSequence';
import { validatePetitionerInModalSequence } from './sequences/validatePetitionerInModalSequence';
import { validatePetitionerSequence } from './sequences/validatePetitionerSequence';
import { validatePractitionerSearchByBarNumberFormSequence } from './sequences/validatePractitionerSearchByBarNumberFormSequence';
import { validatePractitionerSearchByNameFormSequence } from './sequences/validatePractitionerSearchByNameFormSequence';
import { validateRemoveFromTrialSessionSequence } from './sequences/validateRemoveFromTrialSessionSequence';
import { validateSelectDocumentTypeSequence } from './sequences/validateSelectDocumentTypeSequence';
import { validateSetForHearingSequence } from './sequences/validateSetForHearingSequence';
import { validateStatusReportOrderSequence } from '@web-client/presenter/sequences/StatusReportOrder/validateStatusReportOrderSequence';
import { validateTrialSessionHearingNoteSequence } from './sequences/validateTrialSessionHearingNoteSequence';
import { validateTrialSessionNoteSequence } from './sequences/validateTrialSessionNoteSequence';
import { validateTrialSessionPlanningSequence } from './sequences/validateTrialSessionPlanningSequence';
import { validateTrialSessionSequence } from './sequences/validateTrialSessionSequence';
import { validateUpdateCaseModalSequence } from './sequences/validateUpdateCaseModalSequence';
import { validateUpdatePractitionerSequence } from './sequences/validateUpdatePractitionerSequence';
import { validateUploadCorrespondenceDocumentSequence } from './sequences/validateUploadCorrespondenceDocumentSequence';
import { validateUploadCourtIssuedDocumentSequence } from './sequences/validateUploadCourtIssuedDocumentSequence';
import { validateUserContactSequence } from './sequences/validateUserContactSequence';
import { autosaveTrialSessionMinuteSheetSequence } from '@web-client/presenter/sequences/TrialSessionMinutes/autosaveTrialSessionMinuteSheetSequence';
import { navigateToTermBuilderPageSequence } from '@web-client/presenter/sequences/TrialSessions/navigateToTermBuilderPageSequence';
import { gotoTrialSessionTermBuilderSequence } from '@web-client/presenter/sequences/gotoTrialSessionTermBuilderSequence';
import { asyncServiceUnavailablrHandlerSequence } from '@web-client/presenter/sequences/asyncServiceUnavailablrHandlerSequence';
import { showRemovePetitionerEmailModalSequence } from '@web-client/presenter/sequences/showRemovePetitionerEmailModalSequence';
import { removePetitionerEmailSequence } from '@web-client/presenter/sequences/removePetitionerEmailSequence';
import { updateAdvancedSearchResultsSortSequence } from './sequences/updateAdvancedSearchResultsSortSequence';
import { saveMinuteSheetToDraftsSequence } from './sequences/TrialSessionMinutes/saveMinuteSheetToDraftsSequence';
import { showCaseStatusInfoSequence } from '@web-client/presenter/sequences/showCaseStatusInfoSequence';
import { openConfirmTrialSessionLocationChangeModalSequence } from '@web-client/presenter/sequences/openConfirmTrialSessionLocationChangeModalSequence';
import { initFilingFeePaymentSequence } from '@web-client/presenter/sequences/initFilingFeePaymentSequence';
import { initMyCasesFilingFeePaymentSequence } from '@web-client/presenter/sequences/initMyCasesFilingFeePaymentSequence';
import { paymentCancelSequence } from '@web-client/presenter/sequences/paymentCancelSequence';
import { paymentSuccessSequence } from '@web-client/presenter/sequences/paymentSuccessSequence';
import { setClerkOfCourtDashboardOptionsSequence } from '@web-client/presenter/sequences/setClerkOfCourtDashboardOptionSequence';
import { loadClerkOfCourtDashboardSequence } from '@web-client/presenter/sequences/loadClerkOfCourtDashboardSequence';
import { setDashboardCaseListPageSequence } from '@web-client/presenter/sequences/setDashboardCaseListPageSequence';
import { authCodeSequence } from '@web-client/presenter/sequences/authCodeSequence';
import { idpLoginSequence } from '@web-client/presenter/sequences/Login/idpLoginSequence';

export const presenterSequences = {
  addAnotherIrsNoticeToFormSequence,
  addCaseToTrialSessionSequence:
    addCaseToTrialSessionSequence as unknown as Function,
  addFactOrReasonSequence,
  addMinuteSheetFormRowSequence,
  addPenaltyInputSequence: addPenaltyInputSequence as unknown as Function,
  addStatisticToFormSequence: addStatisticToFormSequence as unknown as Function,
  addSupportingDocumentToFormSequence:
    addSupportingDocumentToFormSequence as unknown as Function,
  adminContactUpdateCompleteSequence:
    adminContactUpdateCompleteSequence as unknown as Function,
  adminContactUpdateInitialUpdateCompleteSequence:
    adminContactUpdateInitialUpdateCompleteSequence as unknown as Function,
  adminContactUpdateProgressSequence:
    adminContactUpdateProgressSequence as unknown as Function,
  advancedSearchTabChangeSequence:
    advancedSearchTabChangeSequence as unknown as Function,
  archiveDraftDocumentModalSequence:
    archiveDraftDocumentModalSequence as unknown as Function,
  archiveDraftDocumentSequence:
    archiveDraftDocumentSequence as unknown as Function,
  assignSelectedWorkItemsSequence:
    assignSelectedWorkItemsSequence as unknown as Function,
  associateIrsPractitionerWithCaseSequence:
    associateIrsPractitionerWithCaseSequence as unknown as Function,
  associatePrivatePractitionerWithCaseSequence:
    associatePrivatePractitionerWithCaseSequence as unknown as Function,
  autosaveTrialSessionMinuteSheetSequence,
  asyncServiceUnavailablrHandlerSequence:
    asyncServiceUnavailablrHandlerSequence as unknown as Function,
  autoSaveTrialSessionWorkingCopySequence:
    autoSaveTrialSessionWorkingCopySequence as unknown as Function,
  batchCompleteMessageSequence:
    batchCompleteMessageSequence as unknown as Function,
  batchDownloadDocketEntriesSequence,
  batchDownloadErrorSequence: batchDownloadErrorSequence as unknown as Function,
  batchDownloadReadySequence: batchDownloadReadySequence as unknown as Function,
  batchDownloadTrialSessionSequence:
    batchDownloadTrialSessionSequence as unknown as Function,
  blockCaseFromTrialSequence: blockCaseFromTrialSequence as unknown as Function,
  editRemoteStatusSequence: editRemoteStatusSequence as unknown as Function,
  broadcastLogoutSequence: broadcastLogoutSequence as unknown as Function,
  calculatePenaltiesSequence: calculatePenaltiesSequence as unknown as Function,
  canEditContactInformationSequence:
    canEditContactInformationSequence as unknown as Function,
  cancelAddDraftDocumentSequence:
    cancelAddDraftDocumentSequence as unknown as Function,
  cancelAddStatisticSequence: cancelAddStatisticSequence as unknown as Function,
  cancelAndNavigateToCorrespondenceSequence:
    cancelAndNavigateToCorrespondenceSequence as unknown as Function,
  cancelRemovePetitionerSequence:
    cancelRemovePetitionerSequence as unknown as Function,
  caseDetailPrimaryTabChangeSequence:
    caseDetailPrimaryTabChangeSequence as unknown as Function,
  cerebralBindSimpleSetStateSequence:
    cerebralBindSimpleSetStateSequence as unknown as Function,
  changeTabAndSetViewerDocumentToDisplaySequence:
    changeTabAndSetViewerDocumentToDisplaySequence as unknown as Function,
  checkForNegativeValueSequence:
    checkForNegativeValueSequence as unknown as Function,
  chooseModalWizardStepSequence:
    chooseModalWizardStepSequence as unknown as Function,
  chooseWizardStepSequence: chooseWizardStepSequence as unknown as Function,
  chooseWorkQueueSequence: chooseWorkQueueSequence as unknown as Function,
  clearAdvancedSearchFormSequence:
    clearAdvancedSearchFormSequence as unknown as Function,
  clearAlertSequence: clearAlertSequence as unknown as Function,
  clearDropDownMenuStateSequence:
    clearDropDownMenuStateSequence as unknown as Function,
  clearRemoteStatusSequence: clearRemoteStatusSequence as unknown as Function,
  clearExistingDocumentSequence:
    clearExistingDocumentSequence as unknown as Function,
  clearModalFormSequence: clearModalFormSequence as unknown as Function,
  clearModalSequence: clearModalSequence as unknown as Function,
  clearMotionOrderResponseFormSequence,
  clearDashboardCaseListPageSequence:
    clearDashboardCaseListPageSequence as unknown as Function,
  clearOpenClosedCasesCurrentPageSequence:
    clearOpenClosedCasesCurrentPageSequence as unknown as Function,
  clearOptionalCustomCaseReportFilterSequence,
  clearPdfPreviewUrlSequence: clearPdfPreviewUrlSequence as unknown as Function,
  clearPreferredTrialCitySequence:
    clearPreferredTrialCitySequence as unknown as Function,
  clearSelectedWorkItemsSequence:
    clearSelectedWorkItemsSequence as unknown as Function,
  addAdditionalOrderTextSequence:
    addAdditionalOrderTextSequence as unknown as Function,
  cancelGrantDenyMotionSequence:
    cancelGrantDenyMotionSequence as unknown as Function,
  clearGrantDenyMotionFormSequence:
    clearGrantDenyMotionFormSequence as unknown as Function,
  clearStatusReportOrderFormSequence,
  gotoGrantDenyMotionSequence:
    gotoGrantDenyMotionSequence as unknown as Function,
  grantDenyMotionPdfPreviewSequence:
    grantDenyMotionPdfPreviewSequence as unknown as Function,
  removeAdditionalOrderTextSequence:
    removeAdditionalOrderTextSequence as unknown as Function,
  submitGrantDenyMotionSequence:
    submitGrantDenyMotionSequence as unknown as Function,
  updateGrantDenyMotionFormValueSequence:
    updateGrantDenyMotionFormValueSequence as unknown as Function,
  validateGrantDenyMotionSequence:
    validateGrantDenyMotionSequence as unknown as Function,
  clearViewerDocumentToDisplaySequence:
    clearViewerDocumentToDisplaySequence as unknown as Function,
  closeModalAndNavigateBackSequence:
    closeModalAndNavigateBackSequence as unknown as Function,
  closeModalAndNavigateSequence:
    closeModalAndNavigateSequence as unknown as Function,
  closeModalAndNavigateToMaintenanceSequence:
    closeModalAndNavigateToMaintenanceSequence as unknown as Function,
  closeModalAndRefetchCase: closeModalAndRefetchCase as unknown as Function,
  closeModalAndReturnToCaseDetailDraftDocumentsSequence:
    closeModalAndReturnToCaseDetailDraftDocumentsSequence as unknown as Function,
  closeModalAndReturnToCaseDetailSequence:
    closeModalAndReturnToCaseDetailSequence as unknown as Function,
  closeModalAndReturnToDashboardSequence:
    closeModalAndReturnToDashboardSequence as unknown as Function,
  closeModalAndReturnToPractitionerDocumentsPageSequence:
    closeModalAndReturnToPractitionerDocumentsPageSequence as unknown as Function,
  closeModalAndReturnToTrialSessionsSequence:
    closeModalAndReturnToTrialSessionsSequence as unknown as Function,
  closeTrialSessionSequence: closeTrialSessionSequence as unknown as Function,
  closeVerifyEmailModalAndNavigateToMyAccountSequence:
    closeVerifyEmailModalAndNavigateToMyAccountSequence as unknown as Function,
  closeVerifyEmailModalAndNavigateToPractitionerDetailSequence:
    closeVerifyEmailModalAndNavigateToPractitionerDetailSequence as unknown as Function,
  completeDocketEntryQCAndSendMessageSequence:
    completeDocketEntryQCAndSendMessageSequence as unknown as Function,
  completeDocketEntryQCSequence:
    completeDocketEntryQCSequence as unknown as Function,
  completeDocumentSelectSequence:
    completeDocumentSelectSequence as unknown as Function,
  completeMessageErrorSequence,
  completeMessageSequence: completeMessageSequence as unknown as Function,
  completeMessageSuccessSequence,
  completePrintPaperPetitionReceiptSequence:
    completePrintPaperPetitionReceiptSequence as unknown as Function,
  completeTrialSessionCalendarSequence,
  confirmSignUpSequence,
  confirmWorkItemAlreadyCompleteSequence:
    confirmWorkItemAlreadyCompleteSequence as unknown as Function,
  consolidatedCaseCheckboxAllChangeSequence:
    consolidatedCaseCheckboxAllChangeSequence as unknown as Function,
  contactPrimaryCountryTypeChangeSequence:
    contactPrimaryCountryTypeChangeSequence as unknown as Function,
  convertHtml2PdfSequence: convertHtml2PdfSequence as unknown as Function,
  copyPrimaryContactSequence: copyPrimaryContactSequence as unknown as Function,
  countryTypeUserContactChangeSequence:
    countryTypeUserContactChangeSequence as unknown as Function,
  createCaseDeadlineSequence: createCaseDeadlineSequence as unknown as Function,
  createMessageSequence: createMessageSequence as unknown as Function,
  deleteCalendarNoteSequence: deleteCalendarNoteSequence as unknown as Function,
  deleteCaseDeadlineSequence: deleteCaseDeadlineSequence as unknown as Function,
  deleteCaseNoteSequence: deleteCaseNoteSequence as unknown as Function,
  deleteCorrespondenceDocumentSequence:
    deleteCorrespondenceDocumentSequence as unknown as Function,
  deleteDeficiencyStatisticsSequence:
    deleteDeficiencyStatisticsSequence as unknown as Function,
  deleteJudgesCaseNoteFromCaseDetailSequence:
    deleteJudgesCaseNoteFromCaseDetailSequence as unknown as Function,
  deleteOtherStatisticsSequence:
    deleteOtherStatisticsSequence as unknown as Function,
  deletePractitionerDocumentSequence:
    deletePractitionerDocumentSequence as unknown as Function,
  deleteTrialSessionSequence: deleteTrialSessionSequence as unknown as Function,
  deleteUploadedPdfSequence: deleteUploadedPdfSequence as unknown as Function,
  deleteUserCaseNoteFromWorkingCopySequence:
    deleteUserCaseNoteFromWorkingCopySequence as unknown as Function,
  deleteValidationErrorMessageSequence,
  deleteWorkingCopySessionNoteSequence:
    deleteWorkingCopySessionNoteSequence as unknown as Function,
  disengageAppMaintenanceSequence:
    disengageAppMaintenanceSequence as unknown as Function,
  dismissAddEditCaseWorksheetModalSequence:
    dismissAddEditCaseWorksheetModalSequence as unknown as Function,
  dismissAlertSequence: dismissAlertSequence as unknown as Function,
  dismissModalSequence: dismissModalSequence as unknown as Function,
  dismissModalAndClearRedirectSequence:
    dismissModalAndClearRedirectSequence as unknown as Function,
  dismissThirtyDayTrialAlertSequence:
    dismissThirtyDayTrialAlertSequence as unknown as Function,
  displayProgressSpinnerSequence,
  handleEditedTrialSessionSequence,
  downloadCsvFileSequence: downloadCsvFileSequence as unknown as Function,
  downloadMinuteSheetFormPdfSequence,
  saveMinuteSheetToDraftsSequence,
  editCorrespondenceDocumentSequence:
    editCorrespondenceDocumentSequence as unknown as Function,
  editUnsignedDraftDocumentSequence,
  editUploadCourtIssuedDocumentSequence:
    editUploadCourtIssuedDocumentSequence as unknown as Function,
  exportCsvCustomCaseReportSequence:
    exportCsvCustomCaseReportSequence as unknown as Function,
  exportPendingReportSequence:
    exportPendingReportSequence as unknown as Function,
  exportTrialLocationToCsvSequence,
  fetchUserNotificationsSequence:
    fetchUserNotificationsSequence as unknown as Function,
  fileAndServeCourtIssuedDocumentFromDocketEntrySequence:
    fileAndServeCourtIssuedDocumentFromDocketEntrySequence as unknown as Function,
  filePetitionCompleteStep1Sequence,
  filePetitionCompleteStep2Sequence,
  filePetitionCompleteStep3Sequence,
  filePetitionCompleteStep4Sequence,
  filePetitionCompleteStep5Sequence,
  filePetitionCompleteStep6Sequence,
  filePetitionGoBackAStepSequence,
  filterCaseDeadlinesByJudgeSequence:
    filterCaseDeadlinesByJudgeSequence as unknown as Function,
  formCancelToggleCancelSequence:
    formCancelToggleCancelSequence as unknown as Function,
  formatAndUpdateDateFromDatePickerSequence,
  forwardMessageSequence: forwardMessageSequence as unknown as Function,
  generateCaseCaptionSequence:
    generateCaseCaptionSequence as unknown as Function,
  generatePdfFromScanSessionSequence:
    generatePdfFromScanSessionSequence as unknown as Function,
  getBlockedCasesByTrialLocationSequence:
    getBlockedCasesByTrialLocationSequence as unknown as Function,
  getCaseInventoryReportSequence:
    getCaseInventoryReportSequence as unknown as Function,
  getCustomCaseReportSequence,
  getUsersInSectionSequence: getUsersInSectionSequence as unknown as Function,
  goToChangePasswordSequence,
  goToCreatePetitionerAccountSequence,
  goToForgotPasswordSequence,
  goToTrialSessionMinutesSequence,
  goToOrderResponseSequence,
  goToVerificationSentSequence:
    goToVerificationSentSequence as unknown as Function,
  gotoAccessibilityStatementSequence:
    gotoAccessibilityStatementSequence as unknown as Function,
  gotoAddCourtIssuedDocketEntrySequence:
    gotoAddCourtIssuedDocketEntrySequence as unknown as Function,
  gotoAddDeficiencyStatisticsSequence:
    gotoAddDeficiencyStatisticsSequence as unknown as Function,
  gotoAddOtherStatisticsSequence:
    gotoAddOtherStatisticsSequence as unknown as Function,
  gotoAddPaperFilingSequence: gotoAddPaperFilingSequence as unknown as Function,
  gotoAddPetitionerToCaseSequence:
    gotoAddPetitionerToCaseSequence as unknown as Function,
  gotoAddTrialSessionSequence:
    gotoAddTrialSessionSequence as unknown as Function,
  gotoAdvancedSearchSequence: gotoAdvancedSearchSequence as unknown as Function,
  gotoBeforeStartCaseSequence:
    gotoBeforeStartCaseSequence as unknown as Function,
  gotoBeforeYouFileDocumentSequence:
    gotoBeforeYouFileDocumentSequence as unknown as Function,
  gotoBlockedCasesReportSequence:
    gotoBlockedCasesReportSequence as unknown as Function,
  gotoCaseAssociationRequestSequence:
    gotoCaseAssociationRequestSequence as unknown as Function,
  gotoCaseDeadlineReportSequence:
    gotoCaseDeadlineReportSequence as unknown as Function,
  gotoCaseDetailSequence: gotoCaseDetailSequence as unknown as Function,
  gotoCaseInventoryReportSequence:
    gotoCaseInventoryReportSequence as unknown as Function,
  gotoCaseSearchNoMatchesSequence:
    gotoCaseSearchNoMatchesSequence as unknown as Function,
  gotoChangeLoginAndServiceEmailSequence:
    gotoChangeLoginAndServiceEmailSequence as unknown as Function,
  gotoColdCaseReportSequence: gotoColdCaseReportSequence as unknown as Function,
  gotoCompleteDocketEntryQCSequence:
    gotoCompleteDocketEntryQCSequence as unknown as Function,
  gotoContactEditSequence: gotoContactEditSequence as unknown as Function,
  gotoContactSequence: gotoContactSequence as unknown as Function,
  gotoCreateOrderSequence: gotoCreateOrderSequence as unknown as Function,
  gotoCreatePractitionerUserSequence:
    gotoCreatePractitionerUserSequence as unknown as Function,
  gotoCustomCaseReportSequence:
    gotoCustomCaseReportSequence as unknown as Function,
  gotoDashboardSequence: gotoDashboardSequence as unknown as Function,
  gotoDocketClerkReportSequence:
    gotoDocketClerkReportSequence as unknown as Function,
  gotoDocketEntryQcSequence: gotoDocketEntryQcSequence as unknown as Function,
  gotoEditCaseDetailsSequence:
    gotoEditCaseDetailsSequence as unknown as Function,
  gotoEditCorrespondenceDocumentSequence:
    gotoEditCorrespondenceDocumentSequence as unknown as Function,
  gotoEditCourtIssuedDocketEntrySequence:
    gotoEditCourtIssuedDocketEntrySequence as unknown as Function,
  gotoEditDeficiencyStatisticSequence:
    gotoEditDeficiencyStatisticSequence as unknown as Function,
  gotoEditDocketEntryMetaSequence:
    gotoEditDocketEntryMetaSequence as unknown as Function,
  gotoEditOrderSequence,
  gotoEditOtherStatisticsSequence:
    gotoEditOtherStatisticsSequence as unknown as Function,
  gotoEditPaperFilingSequence:
    gotoEditPaperFilingSequence as unknown as Function,
  gotoEditPetitionerCounselSequence:
    gotoEditPetitionerCounselSequence as unknown as Function,
  gotoEditPetitionerInformationInternalSequence:
    gotoEditPetitionerInformationInternalSequence as unknown as Function,
  gotoEditPractitionerUserSequence:
    gotoEditPractitionerUserSequence as unknown as Function,
  gotoEditRespondentCounselSequence:
    gotoEditRespondentCounselSequence as unknown as Function,
  gotoEditTrialSessionSequence:
    gotoEditTrialSessionSequence as unknown as Function,
  gotoEditUploadCourtIssuedDocumentSequence:
    gotoEditUploadCourtIssuedDocumentSequence as unknown as Function,
  gotoFileDocumentSequence: gotoFileDocumentSequence as unknown as Function,
  gotoIdleLogoutSequence,
  gotoJudgeActivityReportSequence:
    gotoJudgeActivityReportSequence as unknown as Function,
  gotoLoginSequence,
  gotoMaintenanceSequence: gotoMaintenanceSequence as unknown as Function,
  gotoMessageDetailSequence: gotoMessageDetailSequence as unknown as Function,
  gotoMessagesSequence: gotoMessagesSequence as unknown as Function,
  gotoMyAccountSequence: gotoMyAccountSequence as unknown as Function,
  gotoPdfPreviewSequence: gotoPdfPreviewSequence as unknown as Function,
  gotoPendingReportSequence: gotoPendingReportSequence as unknown as Function,
  gotoPetitionFlowSequence,
  gotoPetitionQcSequence: gotoPetitionQcSequence as unknown as Function,
  gotoPractitionerAddDocumentSequence:
    gotoPractitionerAddDocumentSequence as unknown as Function,
  gotoPractitionerDetailSequence:
    gotoPractitionerDetailSequence as unknown as Function,
  gotoPractitionerDocumentationSequence:
    gotoPractitionerDocumentationSequence as unknown as Function,
  gotoPractitionerEditDocumentSequence:
    gotoPractitionerEditDocumentSequence as unknown as Function,
  gotoPrintPaperServiceSequence:
    gotoPrintPaperServiceSequence as unknown as Function,
  gotoPrintPaperTrialNoticesSequence:
    gotoPrintPaperTrialNoticesSequence as unknown as Function,
  gotoPrintPractitionerCasesSequence:
    gotoPrintPractitionerCasesSequence as unknown as Function,
  gotoPrintableCaseConfirmationSequence:
    gotoPrintableCaseConfirmationSequence as unknown as Function,
  gotoPrintableCaseInventoryReportSequence:
    gotoPrintableCaseInventoryReportSequence as unknown as Function,
  gotoPrintableDocketRecordSequence:
    gotoPrintableDocketRecordSequence as unknown as Function,
  gotoPrintablePendingReportForCaseSequence:
    gotoPrintablePendingReportForCaseSequence as unknown as Function,
  gotoPrintablePendingReportSequence:
    gotoPrintablePendingReportSequence as unknown as Function,
  gotoPrintableTrialSessionWorkingCopySequence:
    gotoPrintableTrialSessionWorkingCopySequence as unknown as Function,
  gotoPrivacySequence: gotoPrivacySequence as unknown as Function,
  gotoReviewSavedPetitionSequence:
    gotoReviewSavedPetitionSequence as unknown as Function,
  gotoSignOrderSequence: gotoSignOrderSequence as unknown as Function,
  gotoStartCaseWizardSequence:
    gotoStartCaseWizardSequence as unknown as Function,
  gotoStatusReportOrderSequence,
  gotoStyleGuideSequence: gotoStyleGuideSequence as unknown as Function,
  gotoTrialLocationSequence,
  gotoTrialSessionDetailSequence: gotoTrialSessionDetailsSequence,
  gotoTrialSessionPlanningReportViewSequence,
  gotoTrialSessionTermBuilderSequence,
  gotoTrialSessionWorkingCopySequence:
    gotoTrialSessionWorkingCopySequence as unknown as Function,
  gotoTrialSessionsSequence,
  gotoUploadCorrespondenceDocumentSequence:
    gotoUploadCorrespondenceDocumentSequence as unknown as Function,
  gotoUploadCourtIssuedDocumentSequence:
    gotoUploadCourtIssuedDocumentSequence as unknown as Function,
  gotoUserContactEditSequence:
    gotoUserContactEditSequence as unknown as Function,
  gotoWorkQueueSequence: gotoWorkQueueSequence as unknown as Function,
  gotoRecentFilingsSequence: gotoRecentFilingsSequence as unknown as Function,
  handleAppHasUpdatedSequence,
  idpLoginSequence: idpLoginSequence as unknown as Function,
  initAppSequence,
  initFilingFeePaymentSequence:
    initFilingFeePaymentSequence as unknown as Function,
  initMyCasesFilingFeePaymentSequence:
    initMyCasesFilingFeePaymentSequence as unknown as Function,
  leaveCaseForLaterServiceSequence:
    leaveCaseForLaterServiceSequence as unknown as Function,
  loadClerkOfCourtDashboardSequence:
    loadClerkOfCourtDashboardSequence as unknown as Function,
  loadDefaultDocketViewerDocumentToDisplaySequence:
    loadDefaultDocketViewerDocumentToDisplaySequence as unknown as Function,
  loadDefaultDraftViewerDocumentToDisplaySequence:
    loadDefaultDraftViewerDocumentToDisplaySequence as unknown as Function,
  loadDefaultViewerCorrespondenceSequence:
    loadDefaultViewerCorrespondenceSequence as unknown as Function,
  loadPdfForTabSequence: loadPdfForTabSequence as unknown as Function,
  loadRecentFilingsSequence: loadRecentFilingsSequence as unknown as Function,
  motionOrderResponsePdfPreviewSequence,
  navigateBackSequence: navigateBackSequence as unknown as Function,
  navigateToCaseDetailFromPaperServiceSequence:
    navigateToCaseDetailFromPaperServiceSequence as unknown as Function,
  navigateToCaseDetailSequence:
    navigateToCaseDetailSequence as unknown as Function,
  navigateToCaseDetailWithDraftDocumentSequence:
    navigateToCaseDetailWithDraftDocumentSequence as unknown as Function,
  navigateToCreatePetitionerAccountSequence,
  navigateToEditOrderSequence,
  navigateToForgotPasswordSequence,
  navigateToLoginSequence,
  navigateToPathAndSetRedirectUrlSequence:
    navigateToPathAndSetRedirectUrlSequence as unknown as Function,
  navigateToPathSequence: navigateToPathSequence as unknown as Function,
  navigateToPrintPaperServiceSequence:
    navigateToPrintPaperServiceSequence as unknown as Function,
  navigateToPrintableCaseConfirmationSequence:
    navigateToPrintableCaseConfirmationSequence as unknown as Function,
  navigateToStatusReportOrderSequence,
  navigateToTermBuilderPageSequence,
  navigateToTrialSessionPlanningReportSequence,
  notFoundErrorSequence: notFoundErrorSequence as unknown as Function,
  noticeGenerationCompleteSequence:
    noticeGenerationCompleteSequence as unknown as Function,
  onPractitionerInformationTabSelectSequence:
    onPractitionerInformationTabSelectSequence as unknown as Function,
  openAddDocketNumbersModalSequence:
    openAddDocketNumbersModalSequence as unknown as Function,
  openAddEditCalendarNoteModalSequence:
    openAddEditCalendarNoteModalSequence as unknown as Function,
  openAddEditCaseNoteModalSequence:
    openAddEditCaseNoteModalSequence as unknown as Function,
  openAddEditCaseWorksheetModalSequence:
    openAddEditCaseWorksheetModalSequence as unknown as Function,
  openAddEditDocketEntryWorksheetModalSequence:
    openAddEditDocketEntryWorksheetModalSequence as unknown as Function,
  openAddEditHearingNoteModalSequence:
    openAddEditHearingNoteModalSequence as unknown as Function,
  openAddEditSessionNoteModalSequence:
    openAddEditSessionNoteModalSequence as unknown as Function,
  openAddEditUserCaseNoteModalFromDetailSequence:
    openAddEditUserCaseNoteModalFromDetailSequence as unknown as Function,
  openAddEditUserCaseNoteModalFromListSequence:
    openAddEditUserCaseNoteModalFromListSequence as unknown as Function,
  openAddIrsPractitionerModalSequence:
    openAddIrsPractitionerModalSequence as unknown as Function,
  openAddPrivatePractitionerModalSequence:
    openAddPrivatePractitionerModalSequence as unknown as Function,
  openAddToTrialModalSequence:
    openAddToTrialModalSequence as unknown as Function,
  openAppMaintenanceModalSequence:
    openAppMaintenanceModalSequence as unknown as Function,
  openEditRemoteTrialModalSequence:
    openEditRemoteTrialModalSequence as unknown as Function,
  openAppUpdatedModalSequence,
  openBlockFromTrialModalSequence:
    openBlockFromTrialModalSequence as unknown as Function,
  openEditRemoteStatusModalSequence:
    openEditRemoteStatusModalSequence as unknown as Function,
  openCancelDraftDocumentModalSequence:
    openCancelDraftDocumentModalSequence as unknown as Function,
  openCaseDocumentDownloadUrlSequence:
    openCaseDocumentDownloadUrlSequence as unknown as Function,
  openCaseInNewTabSequence: openCaseInNewTabSequence as unknown as Function,
  openCaseInventoryReportModalSequence:
    openCaseInventoryReportModalSequence as unknown as Function,
  openChangeScannerSourceModalSequence:
    openChangeScannerSourceModalSequence as unknown as Function,
  openCleanModalSequence: openCleanModalSequence as unknown as Function,
  openCompleteAndSendMessageModalSequence:
    openCompleteAndSendMessageModalSequence as unknown as Function,
  openCompleteMessageModalSequence:
    openCompleteMessageModalSequence as unknown as Function,
  openConfirmDeleteBatchModalSequence:
    openConfirmDeleteBatchModalSequence as unknown as Function,
  openConfirmDeleteCorrespondenceModalSequence:
    openConfirmDeleteCorrespondenceModalSequence as unknown as Function,
  openConfirmDeleteDeficiencyStatisticsModalSequence:
    openConfirmDeleteDeficiencyStatisticsModalSequence as unknown as Function,
  openConfirmDeleteOtherStatisticsModalSequence:
    openConfirmDeleteOtherStatisticsModalSequence as unknown as Function,
  openConfirmDeletePDFModalSequence:
    openConfirmDeletePDFModalSequence as unknown as Function,
  openConfirmDeleteTrialSessionModalSequence:
    openConfirmDeleteTrialSessionModalSequence as unknown as Function,
  openConfirmEditModalSequence:
    openConfirmEditModalSequence as unknown as Function,
  openConfirmInitiateCourtIssuedFilingServiceModalSequence:
    openConfirmInitiateCourtIssuedFilingServiceModalSequence as unknown as Function,
  openConfirmModalSequence: openConfirmModalSequence as unknown as Function,
  openConfirmPaperServiceModalSequence:
    openConfirmPaperServiceModalSequence as unknown as Function,
  openConfirmRemoveCaseDetailPendingItemModalSequence:
    openConfirmRemoveCaseDetailPendingItemModalSequence as unknown as Function,
  openConfirmRemoveSignatureModalSequence:
    openConfirmRemoveSignatureModalSequence as unknown as Function,
  openConfirmReplacePetitionPdfSequence:
    openConfirmReplacePetitionPdfSequence as unknown as Function,
  openConfirmRescanBatchModalSequence:
    openConfirmRescanBatchModalSequence as unknown as Function,
  openConfirmServeCourtIssuedDocumentSequence:
    openConfirmServeCourtIssuedDocumentSequence as unknown as Function,
  openConfirmServePaperFiledDocumentSequence:
    openConfirmServePaperFiledDocumentSequence as unknown as Function,
  openConfirmServeToIrsModalSequence:
    openConfirmServeToIrsModalSequence as unknown as Function,
  openConfirmTrialSessionLocationChangeModalSequence:
    openConfirmTrialSessionLocationChangeModalSequence as unknown as Function,
  openCreateCaseDeadlineModalSequence:
    openCreateCaseDeadlineModalSequence as unknown as Function,
  openCreateMessageModalSequence:
    openCreateMessageModalSequence as unknown as Function,
  openCreateOrderChooseTypeModalSequence:
    openCreateOrderChooseTypeModalSequence as unknown as Function,
  openCreateTermModalSequence:
    openCreateTermModalSequence as unknown as Function,
  openDeleteCaseDeadlineModalSequence:
    openDeleteCaseDeadlineModalSequence as unknown as Function,
  openDeleteCaseNoteConfirmModalSequence:
    openDeleteCaseNoteConfirmModalSequence as unknown as Function,
  openDeletePractitionerDocumentConfirmModalSequence:
    openDeletePractitionerDocumentConfirmModalSequence as unknown as Function,
  openDeleteSessionNoteConfirmModalSequence:
    openDeleteSessionNoteConfirmModalSequence as unknown as Function,
  openDeleteUserCaseNoteConfirmModalSequence:
    openDeleteUserCaseNoteConfirmModalSequence as unknown as Function,
  openDownloadDocketEntriesModalSequence:
    openDownloadDocketEntriesModalSequence as unknown as Function,
  openEditCaseDeadlineModalSequence:
    openEditCaseDeadlineModalSequence as unknown as Function,
  openEditContactInformationModalSequence:
    openEditContactInformationModalSequence as unknown as Function,
  openEditOrderTitleModalSequence:
    openEditOrderTitleModalSequence as unknown as Function,
  openForwardMessageModalSequence:
    openForwardMessageModalSequence as unknown as Function,
  openGainElectronicAccessToCaseModalSequence:
    openGainElectronicAccessToCaseModalSequence as unknown as Function,
  openItemizedPenaltiesModalSequence:
    openItemizedPenaltiesModalSequence as unknown as Function,
  openMessageAttachmentDocumentSequence:
    openMessageAttachmentDocumentSequence as unknown as Function,
  openPractitionerDocumentDownloadUrlSequence:
    openPractitionerDocumentDownloadUrlSequence as unknown as Function,
  openPrintGeneratedPaperServiceSequence:
    openPrintGeneratedPaperServiceSequence as unknown as Function,
  openPrintableTrialSessionWorkingCopyModalSequence:
    openPrintableTrialSessionWorkingCopyModalSequence as unknown as Function,
  openRemoveFromTrialSessionModalSequence:
    openRemoveFromTrialSessionModalSequence as unknown as Function,
  openRemovePetitionerCounselModalSequence:
    openRemovePetitionerCounselModalSequence as unknown as Function,
  openRemovePetitionerModalSequence:
    openRemovePetitionerModalSequence as unknown as Function,
  openRemoveRespondentCounselModalSequence:
    openRemoveRespondentCounselModalSequence as unknown as Function,
  openReplyToMessageModalSequence:
    openReplyToMessageModalSequence as unknown as Function,
  openSealAddressModalSequence:
    openSealAddressModalSequence as unknown as Function,
  openNewMinuteSheetModalSequence:
    openNewMinuteSheetModalSequence as unknown as Function,
  searchNewMinuteSheetCaseSequence:
    searchNewMinuteSheetCaseSequence as unknown as Function,
  openSealDocketEntryModalSequence:
    openSealDocketEntryModalSequence as unknown as Function,
  openSelectedTrialSessionPaperServicePdfSequence:
    openSelectedTrialSessionPaperServicePdfSequence as unknown as Function,
  openSetCalendarModalSequence:
    openSetCalendarModalSequence as unknown as Function,
  openSetForHearingModalSequence:
    openSetForHearingModalSequence as unknown as Function,
  openStrikeDocketEntryModalSequence:
    openStrikeDocketEntryModalSequence as unknown as Function,
  openTrialSessionPlanningModalSequence:
    openTrialSessionPlanningModalSequence as unknown as Function,
  openUnblockFromTrialModalSequence:
    openUnblockFromTrialModalSequence as unknown as Function,
  openUnsealDocketEntryModalSequence:
    openUnsealDocketEntryModalSequence as unknown as Function,
  openUpdateCaseModalSequence:
    openUpdateCaseModalSequence as unknown as Function,
  paymentCancelSequence: paymentCancelSequence as unknown as Function,
  paymentSuccessSequence: paymentSuccessSequence as unknown as Function,
  paperServiceCompleteSequence:
    paperServiceCompleteSequence as unknown as Function,
  petitionGenerationLiveValidationSequence,
  printPaperServiceForTrialCompleteSequence:
    printPaperServiceForTrialCompleteSequence as unknown as Function,
  printTrialCalendarSequence: printTrialCalendarSequence as unknown as Function,
  printPublicSessionCopySequence:
    printPublicSessionCopySequence as unknown as Function,
  redirectToDashboardSequence:
    redirectToDashboardSequence as unknown as Function,
  refreshPdfSequence: refreshPdfSequence as unknown as Function,
  refreshStatisticsSequence: refreshStatisticsSequence as unknown as Function,
  removeBatchSequence: removeBatchSequence as unknown as Function,
  removeCaseDetailPendingItemSequence:
    removeCaseDetailPendingItemSequence as unknown as Function,
  removeCaseFromTrialSequence:
    removeCaseFromTrialSequence as unknown as Function,
  removeFactOrReasonSequence,
  removeIrsNoticeFromFormSequence,
  removeMinuteSheetFormRowSequence,
  removePetitionForReplacementSequence:
    removePetitionForReplacementSequence as unknown as Function,
  removePetitionerAndUpdateCaptionSequence:
    removePetitionerAndUpdateCaptionSequence as unknown as Function,
  removePetitionerCounselFromCaseSequence:
    removePetitionerCounselFromCaseSequence as unknown as Function,
  removePetitionerEmailSequence,
  removeRespondentCounselFromCaseSequence:
    removeRespondentCounselFromCaseSequence as unknown as Function,
  removeScannedPdfSequence: removeScannedPdfSequence as unknown as Function,
  removeSecondarySupportingDocumentSequence:
    removeSecondarySupportingDocumentSequence as unknown as Function,
  removeSignatureSequence: removeSignatureSequence as unknown as Function,
  removeSupportingDocumentSequence:
    removeSupportingDocumentSequence as unknown as Function,
  replyToMessageSequence: replyToMessageSequence as unknown as Function,
  rescanBatchSequence: rescanBatchSequence as unknown as Function,
  resendVerifyPendingUserEmailSequence,
  resetCaseMenuSequence: resetCaseMenuSequence as unknown as Function,
  resetHeaderAccordionsSequence:
    resetHeaderAccordionsSequence as unknown as Function,
  resetPasswordSequence,
  resetSecondaryAddressSequence,
  resetTrialSessionsFiltersSequence,
  reviewCaseAssociationRequestSequence:
    reviewCaseAssociationRequestSequence as unknown as Function,
  reviewExternalDocumentInformationSequence:
    reviewExternalDocumentInformationSequence as unknown as Function,
  runDocketClerkReportSequence:
    runDocketClerkReportSequence as unknown as Function,
  runTrialSessionPlanningReportSequence,
  saveCourtIssuedDocketEntrySequence:
    saveCourtIssuedDocketEntrySequence as unknown as Function,
  saveDocketEntryForLaterCompleteSequence:
    saveDocketEntryForLaterCompleteSequence as unknown as Function,
  saveDocumentSigningSequence:
    saveDocumentSigningSequence as unknown as Function,
  saveSavedCaseForLaterSequence:
    saveSavedCaseForLaterSequence as unknown as Function,
  scannerStartupSequence: scannerStartupSequence as unknown as Function,
  sealAddressSequence: sealAddressSequence as unknown as Function,
  sealCaseSequence: sealCaseSequence as unknown as Function,
  sealDocketEntrySequence: sealDocketEntrySequence as unknown as Function,
  selectAssigneeSequence: selectAssigneeSequence as unknown as Function,
  selectDateRangeFromCalendarSequence:
    selectDateRangeFromCalendarSequence as unknown as Function,
  selectDocumentForPreviewSequence:
    selectDocumentForPreviewSequence as unknown as Function,
  selectDocumentForScanSequence:
    selectDocumentForScanSequence as unknown as Function,
  selectScannerSequence: selectScannerSequence as unknown as Function,
  selectWorkItemSequence,
  serveCaseToIrsSequence: serveCaseToIrsSequence as unknown as Function,
  serveCourtIssuedDocumentSequence:
    serveCourtIssuedDocumentSequence as unknown as Function,
  serveDocumentCompleteSequence:
    serveDocumentCompleteSequence as unknown as Function,
  serveDocumentErrorSequence: serveDocumentErrorSequence as unknown as Function,
  servePaperFiledDocumentSequence:
    servePaperFiledDocumentSequence as unknown as Function,
  serveThirtyDayNoticeOfTrialSequence:
    serveThirtyDayNoticeOfTrialSequence as unknown as Function,
  serveToIrsCompleteSequence: serveToIrsCompleteSequence as unknown as Function,
  serveToIrsDuplicateErrorSequence:
    serveToIrsDuplicateErrorSequence as unknown as Function,
  serveToIrsErrorSequence: serveToIrsErrorSequence as unknown as Function,
  setBlockedCaseReportProcedureTypeSequence,
  setCaseDetailPageTabSequence:
    setCaseDetailPageTabSequence as unknown as Function,
  setCaseDetailPrimaryTabSequence:
    setCaseDetailPrimaryTabSequence as unknown as Function,
  setCaseTypeToDisplaySequence:
    setCaseTypeToDisplaySequence as unknown as Function,
  setClerkOfCourtDashboardOptionsSequence:
    setClerkOfCourtDashboardOptionsSequence as unknown as Function,
  setCurrentPageIndexSequence:
    setCurrentPageIndexSequence as unknown as Function,
  setCurrentTabSequence,
  setCurrentPaginationPageSequence:
    setCurrentPaginationPageSequence as unknown as Function,
  setDashboardCaseListPageSequence:
    setDashboardCaseListPageSequence as unknown as Function,

  setCustomCaseReportFiltersSequence,
  setDocketClerkReportMessagesTableSortSequence:
    setDocketClerkReportMessagesTableSortSequence as unknown as Function,
  setDocumentForPreviewSequence:
    setDocumentForPreviewSequence as unknown as Function,
  setDocumentForUploadSequence:
    setDocumentForUploadSequence as unknown as Function,
  setDocumentUploadModeSequence:
    setDocumentUploadModeSequence as unknown as Function,
  setForHearingSequence: setForHearingSequence as unknown as Function,
  setHasIrsNoticeSequence,
  setIrsNoticeFalseSequence: setIrsNoticeFalseSequence as unknown as Function,
  setIsLoadingSequence,
  setIsNotLoadingSequence,
  setJudgeActivityReportFiltersSequence,
  setMessageDetailViewerDocumentToDisplaySequence:
    setMessageDetailViewerDocumentToDisplaySequence as unknown as Function,
  setPDFPageForSigningSequence:
    setPDFPageForSigningSequence as unknown as Function,
  setPDFSignatureDataSequence:
    setPDFSignatureDataSequence as unknown as Function,
  setPdfPreviewUrlSequence,
  setPendingReportSelectedJudgeSequence:
    setPendingReportSelectedJudgeSequence as unknown as Function,
  setPetitionTypeSequence,
  setPractitionerClosedCasesPageSequence,
  setPractitionerOpenCasesPageSequence,
  setRecentFilingsTableSortSequence:
    setRecentFilingsTableSortSequence as unknown as Function,
  setSelectedAddressOnFormSequence:
    setSelectedAddressOnFormSequence as unknown as Function,
  setSelectedBatchIndexSequence:
    setSelectedBatchIndexSequence as unknown as Function,
  setSelectedDocumentsForDownloadSequence,
  setSelectedMessagesSequence,
  setTrialSessionCalendarErrorSequence,
  setTrialSessionCalendarSequence,
  setTrialSessionsFiltersSequence,
  setViewerCorrespondenceToDisplaySequence:
    setViewerCorrespondenceToDisplaySequence as unknown as Function,
  setViewerDocumentToDisplaySequence:
    setViewerDocumentToDisplaySequence as unknown as Function,
  setViewerDraftDocumentToDisplaySequence:
    setViewerDraftDocumentToDisplaySequence as unknown as Function,
  showCalculatePenaltiesModalSequence:
    showCalculatePenaltiesModalSequence as unknown as Function,
  showCaseStatusInfoSequence: showCaseStatusInfoSequence as unknown as Function,
  showDocketRecordDetailModalSequence:
    showDocketRecordDetailModalSequence as unknown as Function,
  showFileUploadErrorModalSequence,
  showGenerateNoticesProgressSequence:
    showGenerateNoticesProgressSequence as unknown as Function,
  showMoreClosedCasesSequence:
    showMoreClosedCasesSequence as unknown as Function,
  showMoreOpenCasesSequence: showMoreOpenCasesSequence as unknown as Function,
  showRemovePetitionerEmailModalSequence,
  showPaperServiceProgressSequence:
    showPaperServiceProgressSequence as unknown as Function,
  showThirtyDayNoticeModalSequence:
    showThirtyDayNoticeModalSequence as unknown as Function,
  showViewPetitionerCounselModalSequence:
    showViewPetitionerCounselModalSequence as unknown as Function,
  signOutSequence: signOutSequence as unknown as Function,
  signOutUserInitiatedSequence,
  skipSigningOrderSequence: skipSigningOrderSequence as unknown as Function,
  sortTableSequence,
  startRefreshIntervalSequence:
    startRefreshIntervalSequence as unknown as Function,
  authCodeSequence: authCodeSequence as unknown as Function,
  startScanSequence: startScanSequence as unknown as Function,
  statusReportOrderPdfPreviewSequence,
  strikeDocketEntrySequence: strikeDocketEntrySequence as unknown as Function,
  submitAddConsolidatedCaseSequence:
    submitAddConsolidatedCaseSequence as unknown as Function,
  submitAddDeficiencyStatisticsSequence:
    submitAddDeficiencyStatisticsSequence as unknown as Function,
  submitAddOtherStatisticsSequence:
    submitAddOtherStatisticsSequence as unknown as Function,
  submitAddPetitionerSequence:
    submitAddPetitionerSequence as unknown as Function,
  submitAddPractitionerDocumentSequence:
    submitAddPractitionerDocumentSequence as unknown as Function,
  submitAddPractitionerSequence:
    submitAddPractitionerSequence as unknown as Function,
  submitCaseAdvancedSearchSequence:
    submitCaseAdvancedSearchSequence as unknown as Function,
  submitCaseAssociationRequestSequence:
    submitCaseAssociationRequestSequence as unknown as Function,
  submitCaseDocketNumberSearchSequence:
    submitCaseDocketNumberSearchSequence as unknown as Function,
  submitCaseInventoryReportModalSequence:
    submitCaseInventoryReportModalSequence as unknown as Function,
  submitCaseSearchForConsolidationSequence:
    submitCaseSearchForConsolidationSequence as unknown as Function,
  submitCaseSearchSequence: submitCaseSearchSequence as unknown as Function,
  submitChangeLoginAndServiceEmailSequence:
    submitChangeLoginAndServiceEmailSequence as unknown as Function,
  submitChangePasswordSequence,
  submitCourtIssuedDocketEntrySequence:
    submitCourtIssuedDocketEntrySequence as unknown as Function,
  submitCourtIssuedOrderSequence:
    submitCourtIssuedOrderSequence as unknown as Function,
  submitCreateOrderModalSequence:
    submitCreateOrderModalSequence as unknown as Function,
  submitCreatePetitionerAccountFormSequence:
    submitCreatePetitionerAccountFormSequence as unknown as Function,
  submitCreateTermFormSequence:
    submitCreateTermFormSequence as unknown as Function,
  submitEditContactInModalSequence:
    submitEditContactInModalSequence as unknown as Function,
  submitEditContactSequence: submitEditContactSequence as unknown as Function,
  submitEditDeficiencyStatisticSequence:
    submitEditDeficiencyStatisticSequence as unknown as Function,
  submitEditDocketEntryMetaSequence:
    submitEditDocketEntryMetaSequence as unknown as Function,
  submitEditOrderTitleModalSequence:
    submitEditOrderTitleModalSequence as unknown as Function,
  submitEditOtherStatisticsSequence:
    submitEditOtherStatisticsSequence as unknown as Function,
  submitEditPetitionerCounselSequence:
    submitEditPetitionerCounselSequence as unknown as Function,
  submitEditPetitionerSequence:
    submitEditPetitionerSequence as unknown as Function,
  submitEditPractitionerDocumentSequence:
    submitEditPractitionerDocumentSequence as unknown as Function,
  submitEditRespondentCounselSequence:
    submitEditRespondentCounselSequence as unknown as Function,
  submitExternalDocumentSequence:
    submitExternalDocumentSequence as unknown as Function,
  submitForgotPasswordSequence,
  submitJudgeActivityReportSequence:
    submitJudgeActivityReportSequence as unknown as Function,
  submitJudgeActivityStatisticsReportSequence:
    submitJudgeActivityStatisticsReportSequence as unknown as Function,
  submitLoginSequence,
  submitMotionOrderResponseSequence,
  submitNewMinuteSheetSequence:
    submitNewMinuteSheetSequence as unknown as Function,
  submitOpinionAdvancedSearchSequence:
    submitOpinionAdvancedSearchSequence as unknown as Function,
  submitOrderAdvancedSearchSequence:
    submitOrderAdvancedSearchSequence as unknown as Function,
  submitPaperFilingSequence: submitPaperFilingSequence as unknown as Function,
  submitPetitionFromPaperSequence:
    submitPetitionFromPaperSequence as unknown as Function,
  submitPractitionerBarNumberSearchSequence:
    submitPractitionerBarNumberSearchSequence as unknown as Function,
  submitPractitionerNameSearchSequence:
    submitPractitionerNameSearchSequence as unknown as Function,
  submitRemoveConsolidatedCasesSequence:
    submitRemoveConsolidatedCasesSequence as unknown as Function,
  submitStatusReportOrderSequence,
  submitTrialSessionSequence: submitTrialSessionSequence as unknown as Function,
  submitUpdateAddDocketNumbersToOrderSequence:
    submitUpdateAddDocketNumbersToOrderSequence as unknown as Function,
  submitUpdateCaseModalSequence:
    submitUpdateCaseModalSequence as unknown as Function,
  submitUpdatePetitionerInformationFromModalSequence:
    submitUpdatePetitionerInformationFromModalSequence as unknown as Function,
  submitUpdatePractitionerUserSequence:
    submitUpdatePractitionerUserSequence as unknown as Function,
  submitUpdateUserContactInformationSequence:
    submitUpdateUserContactInformationSequence as unknown as Function,
  thirtyDayNoticePaperServiceCompleteSequence:
    thirtyDayNoticePaperServiceCompleteSequence as unknown as Function,
  toggleAllWorkItemCheckboxChangeSequence:
    toggleAllWorkItemCheckboxChangeSequence as unknown as Function,
  toggleBetaBarSequence: toggleBetaBarSequence as unknown as Function,
  toggleMenuSequence: toggleMenuSequence as unknown as Function,
  toggleMenuStateSequence: toggleMenuStateSequence as unknown as Function,
  toggleMobileDocketSortSequence:
    toggleMobileDocketSortSequence as unknown as Function,
  toggleMobileMenuSequence: toggleMobileMenuSequence as unknown as Function,
  toggleShowPasswordSequence,
  toggleUsaBannerDetailsSequence:
    toggleUsaBannerDetailsSequence as unknown as Function,
  toggleUseContactPrimaryAddressSequence:
    toggleUseContactPrimaryAddressSequence as unknown as Function,
  toggleUseExistingAddressSequence:
    toggleUseExistingAddressSequence as unknown as Function,
  toggleWorkingCopySortSequence,
  unauthorizedErrorSequence: unauthorizedErrorSequence as unknown as Function,
  unblockCaseFromTrialSequence:
    unblockCaseFromTrialSequence as unknown as Function,
  unidentifiedUserErrorSequence:
    unidentifiedUserErrorSequence as unknown as Function,
  unsealAddressSequence: unsealAddressSequence as unknown as Function,
  unsealCaseSequence: unsealCaseSequence as unknown as Function,
  unsealDocketEntrySequence: unsealDocketEntrySequence as unknown as Function,
  updateAddDeficiencyFormValueSequence:
    updateAddDeficiencyFormValueSequence as unknown as Function,
  updateAdvancedOpinionSearchFormValueSequence:
    updateAdvancedOpinionSearchFormValueSequence as unknown as Function,
  updateAdvancedOrderSearchFormValueSequence:
    updateAdvancedOrderSearchFormValueSequence as unknown as Function,
  updateAdvancedSearchFormValueSequence:
    updateAdvancedSearchFormValueSequence as unknown as Function,
  updateAuthenticationFormValueSequence,
  updateBatchDownloadProgressSequence:
    updateBatchDownloadProgressSequence as unknown as Function,
  updateCalendarNoteSequence: updateCalendarNoteSequence as unknown as Function,
  updateCaseAdvancedSearchByNameFormValueSequence:
    updateCaseAdvancedSearchByNameFormValueSequence as unknown as Function,
  updateCaseAssociationFormValueSequence:
    updateCaseAssociationFormValueSequence as unknown as Function,
  updateCaseCheckboxSequence: updateCaseCheckboxSequence as unknown as Function,
  updateCaseDeadlineSequence: updateCaseDeadlineSequence as unknown as Function,
  updateCaseDeadlineReportPageSequence,
  updateCaseDetailsSequence: updateCaseDetailsSequence as unknown as Function,
  updateCaseNoteSequence: updateCaseNoteSequence as unknown as Function,
  updateCasePartyTypeSequence:
    updateCasePartyTypeSequence as unknown as Function,
  updateCaseWorksheetSequence:
    updateCaseWorksheetSequence as unknown as Function,
  updateChambersInCreateMessageModalSequence:
    updateChambersInCreateMessageModalSequence as unknown as Function,
  updateCourtIssuedDocketEntryFormValueSequence:
    updateCourtIssuedDocketEntryFormValueSequence as unknown as Function,
  updateCourtIssuedDocketEntryTitleSequence:
    updateCourtIssuedDocketEntryTitleSequence as unknown as Function,
  updateCreateOrderModalFormValueSequence:
    updateCreateOrderModalFormValueSequence as unknown as Function,
  updateDateRangeForDeadlinesSequence:
    updateDateRangeForDeadlinesSequence as unknown as Function,
  updateDocketEntryFormValueSequence:
    updateDocketEntryFormValueSequence as unknown as Function,
  updateDocketEntryMetaDocumentFormValueSequence:
    updateDocketEntryMetaDocumentFormValueSequence as unknown as Function,
  updateDocketEntryWorksheetSequence:
    updateDocketEntryWorksheetSequence as unknown as Function,
  updateDocketNumberSearchFormSequence:
    updateDocketNumberSearchFormSequence as unknown as Function,
  updateAdvancedSearchResultsSortSequence:
    updateAdvancedSearchResultsSortSequence as unknown as Function,
  updateFileDocumentWizardFormValueSequence:
    updateFileDocumentWizardFormValueSequence as unknown as Function,
  updateFilePetitionSequence,
  updateFilingTypeSequence,
  updateFormValueAndCaseCaptionSequence:
    updateFormValueAndCaseCaptionSequence as unknown as Function,
  updateFormValueAndSecondaryContactInfoSequence:
    updateFormValueAndSecondaryContactInfoSequence as unknown as Function,
  updateFormValueCountryTypeSequence,
  updateFormValueSequence,
  updateFormValueUpdatedSequence,
  updateGenerateNoticesProgressSequence:
    updateGenerateNoticesProgressSequence as unknown as Function,
  updateHearingNoteSequence: updateHearingNoteSequence as unknown as Function,
  updateIrsNoticeIndexPropertySequence,
  updateJudgesCaseNoteOnCaseDetailSequence:
    updateJudgesCaseNoteOnCaseDetailSequence as unknown as Function,
  updateMessageFilterSequence,
  updateMessageModalAttachmentsSequence:
    updateMessageModalAttachmentsSequence as unknown as Function,
  updateModalFormValueSequence:
    updateModalFormValueSequence as unknown as Function,
  updateModalValueSequence: updateModalValueSequence as unknown as Function,
  updateOrderForDesignatingPlaceOfTrialSequence:
    updateOrderForDesignatingPlaceOfTrialSequence as unknown as Function,
  updatePaperServiceProgressSequence:
    updatePaperServiceProgressSequence as unknown as Function,
  updatePartyViewTabSequence: updatePartyViewTabSequence as unknown as Function,
  updatePetitionPaymentFormValueSequence,
  updateQcCompleteForTrialSequence:
    updateQcCompleteForTrialSequence as unknown as Function,
  updateScreenMetadataSequence:
    updateScreenMetadataSequence as unknown as Function,
  updateSearchTermSequence: updateSearchTermSequence as unknown as Function,
  updateSectionInCreateMessageModalSequence:
    updateSectionInCreateMessageModalSequence as unknown as Function,
  updateSessionMetadataSequence,
  updateStartCaseInternalPartyTypeSequence:
    updateStartCaseInternalPartyTypeSequence as unknown as Function,
  updateStatisticsFormValueSequence:
    updateStatisticsFormValueSequence as unknown as Function,
  updateStatusReportOrderFormValueSequence,
  updateStepIndicatorSequence,
  updateTrialSessionCompleteSequence:
    updateTrialSessionCompleteSequence as unknown as Function,
  updateTrialSessionFormDataSequence:
    updateTrialSessionFormDataSequence as unknown as Function,
  updateTrialSessionDateSequence,
  updateTrialSessionMinutesFormSequence,
  updateTrialSessionSequence: updateTrialSessionSequence as unknown as Function,
  updateUserCaseNoteOnWorkingCopySequence:
    updateUserCaseNoteOnWorkingCopySequence as unknown as Function,
  updateWorkingCopySessionNoteSequence:
    updateWorkingCopySessionNoteSequence as unknown as Function,
  uploadCorrespondenceDocumentSequence:
    uploadCorrespondenceDocumentSequence as unknown as Function,
  uploadCourtIssuedDocumentSequence:
    uploadCourtIssuedDocumentSequence as unknown as Function,
  userContactUpdateCompleteSequence:
    userContactUpdateCompleteSequence as unknown as Function,
  userContactUpdateErrorSequence:
    userContactUpdateErrorSequence as unknown as Function,
  userContactUpdateInitialUpdateCompleteSequence:
    userContactUpdateInitialUpdateCompleteSequence as unknown as Function,
  userContactUpdateProgressSequence:
    userContactUpdateProgressSequence as unknown as Function,
  validateAddDeficiencyStatisticsSequence:
    validateAddDeficiencyStatisticsSequence as unknown as Function,
  validateAddIrsPractitionerSequence:
    validateAddIrsPractitionerSequence as unknown as Function,
  validateAddPetitionerSequence:
    validateAddPetitionerSequence as unknown as Function,
  validateAddPractitionerDocumentSequence:
    validateAddPractitionerDocumentSequence as unknown as Function,
  validateAddPractitionerSequence:
    validateAddPractitionerSequence as unknown as Function,
  validateAddPrivatePractitionerSequence:
    validateAddPrivatePractitionerSequence as unknown as Function,
  validateAddToTrialSessionSequence:
    validateAddToTrialSessionSequence as unknown as Function,
  validateBlockFromTrialSequence:
    validateBlockFromTrialSequence as unknown as Function,
  validateEditRemoteStatusSequence:
    validateEditRemoteStatusSequence as unknown as Function,
  validateCaseAdvancedSearchFormSequence:
    validateCaseAdvancedSearchFormSequence as unknown as Function,
  validateCaseAssociationRequestSequence:
    validateCaseAssociationRequestSequence as unknown as Function,
  validateCaseDeadlineSequence:
    validateCaseDeadlineSequence as unknown as Function,
  validateCaseDetailSequence: validateCaseDetailSequence as unknown as Function,
  validateCaseDetailsSequence:
    validateCaseDetailsSequence as unknown as Function,
  validateCaseDocketNumberSearchFormSequence:
    validateCaseDocketNumberSearchFormSequence as unknown as Function,
  validateCaseInventoryReportModalSequence:
    validateCaseInventoryReportModalSequence as unknown as Function,
  validateCaseWorksheetSequence:
    validateCaseWorksheetSequence as unknown as Function,
  validateChangeLoginAndServiceEmailSequence:
    validateChangeLoginAndServiceEmailSequence as unknown as Function,
  validateCourtIssuedDocketEntrySequence:
    validateCourtIssuedDocketEntrySequence as unknown as Function,
  validateCourtOrderSequence,
  validateCreateMessageInModalSequence:
    validateCreateMessageInModalSequence as unknown as Function,
  validateCustomCaseReportSequence,
  validateDocketEntrySequence:
    validateDocketEntrySequence as unknown as Function,
  validateDocketEntryWorksheetSequence:
    validateDocketEntryWorksheetSequence as unknown as Function,
  validateDocumentSequence: validateDocumentSequence as unknown as Function,
  validateNewMinuteSheetModalSequence,
  validateEditPetitionerCounselSequence:
    validateEditPetitionerCounselSequence as unknown as Function,
  validateEditRemoteTrialModalSequence:
    validateEditRemoteTrialModalSequence as unknown as Function,
  validateEditRespondentCounselSequence:
    validateEditRespondentCounselSequence as unknown as Function,
  validateExternalDocumentInformationSequence:
    validateExternalDocumentInformationSequence as unknown as Function,
  validateFileSequence: validateFileSequence as unknown as Function,
  validateFilePetitionStep2Sequence,
  validateFilePetitionStep5Sequence,
  validateMotionOrderResponseSequence:
    validateMotionOrderResponseSequence as unknown as Function,
  validateNoteSequence: validateNoteSequence as unknown as Function,
  validateOpinionSearchSequence:
    validateOpinionSearchSequence as unknown as Function,
  validateOrderSearchSequence:
    validateOrderSearchSequence as unknown as Function,
  validateOrderWithoutBodySequence:
    validateOrderWithoutBodySequence as unknown as Function,
  validatePetitionFromPaperSequence:
    validatePetitionFromPaperSequence as unknown as Function,
  validatePetitionerInModalSequence:
    validatePetitionerInModalSequence as unknown as Function,
  validatePetitionerSequence: validatePetitionerSequence as unknown as Function,
  validatePractitionerSearchByBarNumberFormSequence:
    validatePractitionerSearchByBarNumberFormSequence as unknown as Function,
  validatePractitionerSearchByNameFormSequence:
    validatePractitionerSearchByNameFormSequence as unknown as Function,
  validateRemoveFromTrialSessionSequence:
    validateRemoveFromTrialSessionSequence as unknown as Function,
  validateSelectDocumentTypeSequence:
    validateSelectDocumentTypeSequence as unknown as Function,
  validateSetForHearingSequence:
    validateSetForHearingSequence as unknown as Function,
  validateStatusReportOrderSequence,
  validateTrialSessionHearingNoteSequence:
    validateTrialSessionHearingNoteSequence as unknown as Function,
  validateTrialSessionNoteSequence:
    validateTrialSessionNoteSequence as unknown as Function,
  validateTrialSessionPlanningSequence,
  validateTrialSessionSequence:
    validateTrialSessionSequence as unknown as Function,
  validateUpdateCaseModalSequence:
    validateUpdateCaseModalSequence as unknown as Function,
  validateUpdatePractitionerSequence:
    validateUpdatePractitionerSequence as unknown as Function,
  validateUploadCorrespondenceDocumentSequence:
    validateUploadCorrespondenceDocumentSequence as unknown as Function,
  validateUploadCourtIssuedDocumentSequence:
    validateUploadCourtIssuedDocumentSequence as unknown as Function,
  validateUserContactSequence:
    validateUserContactSequence as unknown as Function,
};

/**
 * Main Cerebral module
 */
export const presenter = {
  catch: [
    // ORDER MATTERS! Based on inheritance, the first match will be used
    [InvalidRequestError, setCurrentPageErrorSequence], // 418, other unknown 4xx series
    [ServerInvalidResponseError, setCurrentPageErrorSequence], // 501, 503, etc
    [UnauthorizedRequestError, unauthorizedErrorSequence], // 403
    [NotFoundError, notFoundErrorSequence], //404
    [UnidentifiedUserError, unidentifiedUserErrorSequence], //401
    [GatewayTimeoutError, gatewayTimeoutErrorSequence], //504
    [ActionError, setCurrentPageErrorSequence], // generic error handler
  ],
  providers: {} as {
    applicationContext: ClientApplicationContext;
    router: {};
  } & { socket: { start: () => void; stop: () => void } } & {
    path: any;
  },
  sequences: presenterSequences,
  state: cloneDeep(initialState),
};

export type Sequences = typeof presenterSequences;

declare global {
  type ActionProps<
    Props = any,
    ApplicationContext = ClientApplicationContext,
  > = {
    applicationContext: ApplicationContext;
    get: <T>(slice: T) => T;
    store: {
      toggle: (key: string) => void;
      set: (key: any, value: any) => void;
      merge: (key: any, value: any) => void;
      unset: (key: any) => void;
      increment: (key: any) => void;
    };
    path: any;
    props: Props;
    router: any;
  };
}
