import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

/**
 * Stamps "Page X of Y" (and the document reference) at the foot of every page of a PDF.
 * expo-print's WebKit renderer can't draw CSS page-margin boxes, so numbers are added after
 * rendering. Pure JS, runs on device and offline.
 */
export async function stampPageNumbers(pdf: string | Uint8Array, reference: string | null): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdf);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;
  pages.forEach((page, i) => {
    const text = `${reference ? `${reference} · ` : ''}Page ${i + 1} of ${total}`.replace('·', '-');
    const size = 8;
    const width = font.widthOfTextAtSize(text, size);
    const { width: pw } = page.getSize();
    page.drawText(text, { x: (pw - width) / 2, y: 22, size, font, color: rgb(0.32, 0.39, 0.36) });
  });
  return doc.save();
}
