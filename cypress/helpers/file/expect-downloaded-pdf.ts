const normalizePdfText = (pdfText: string): string => {
  return pdfText.replace(/\s+/g, ' ').trim();
};

export function clickAndExpectDownloadedPdfToMatchFixture({
  click,
  fixturePath,
  request,
}: {
  click: () => void;
  fixturePath: string;
  request: 'document-download-url' | 'download-policy-url';
}): void {
  const alias = `pdf-${fixturePath.replace(/[^a-z0-9]/gi, '-')}`;
  cy.intercept('GET', `**/${request}`).as(alias);
  click();
  cy.wait(`@${alias}`).then(({ response }) => {
    const url = response?.body?.url;
    if (typeof url !== 'string') {
      throw new Error(`${request} did not return a url`);
    }
    const downloadedPath = `cypress/downloads/${alias}.pdf`;
    cy.request({ encoding: 'binary', url }).then(downloadedPdf => {
      expect(downloadedPdf.status).to.equal(200);
      cy.writeFile(downloadedPath, downloadedPdf.body, 'binary')
        .then(() => {
          return cy.task<string>('parsePdf', { filePath: downloadedPath });
        })
        .then(downloadedText => {
          return cy
            .task<string>('parsePdf', {
              filePath: `cypress/helpers/file/${fixturePath}`,
            })
            .then(expectedText => {
              expect(normalizePdfText(downloadedText)).to.equal(
                normalizePdfText(expectedText),
              );
            });
        });
    });
  });
}
