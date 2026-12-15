export const docketClerkSignsOrderOperation = async (
  cerebralTest,
): Promise<void> => {
  await cerebralTest.runSequence('gotoSignOrderSequence', {
    docketEntryId: cerebralTest.docketEntryId,
    docketNumber: cerebralTest.docketNumber,
  });

  await cerebralTest.runSequence('setPDFSignatureDataSequence', {
    signatureData: {
      scale: 1,
      x: 100,
      y: 100,
    },
  });

  await cerebralTest.runSequence('saveDocumentSigningSequence');
};

export const docketClerkSignsOrder = cerebralTest =>
  it('Docket clerk signs order', async () => {
    await docketClerkSignsOrderOperation(cerebralTest);
  });
