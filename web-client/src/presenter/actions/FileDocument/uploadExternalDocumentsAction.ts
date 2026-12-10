import { FileUploadProgressType } from '@shared/business/entities/EntityConstants';
import { pollForCoversheetComplete } from '@web-client/presenter/utilities/pollForCoversheetComplete';
import { state } from '@web-client/presenter/app.cerebral';

export const uploadExternalDocumentsAction = async ({
  applicationContext,
  get,
  path,
  props,
}: ActionProps<{
  fileUploadProgressMap: Record<string, FileUploadProgressType>;
  files: File;
  documentMetadata: any;
}>) => {
  const { documentMetadata, files, fileUploadProgressMap } = props;
  const { docketNumber } = get(state.caseDetail);
  const user = get(state.user);

  try {
    const { docketEntryIdsAdded } = await applicationContext
      .getUseCases()
      .uploadExternalDocumentsInteractor(
        applicationContext,
        {
          documentFiles: files,
          documentMetadata,
          fileUploadProgressMap,
        },
        user,
      );

    await pollForCoversheetComplete({
      applicationContext,
      docketEntryIds: docketEntryIdsAdded,
      docketNumber,
    });

    return path.success({
      docketNumber,
      documentsFiled: documentMetadata,
      fileAcrossConsolidatedGroup: documentMetadata.fileAcrossConsolidatedGroup,
    });
  } catch (err) {
    const errorMessage =
      err instanceof Error
        ? `${err.name}: ${err.message}`
        : typeof err === 'object' &&
            err !== null &&
            'message' in err &&
            typeof err.message === 'string'
          ? err.message
          : String(err);

    await applicationContext
      .getUseCases()
      .logErrorInteractor(applicationContext, {
        error: errorMessage,
      });
    return path.error();
  }
};
