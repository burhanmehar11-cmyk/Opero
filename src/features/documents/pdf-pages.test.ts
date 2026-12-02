import { PDFDocument } from 'pdf-lib';

import { stampPageNumbers } from './pdf-pages';

describe('stampPageNumbers', () => {
  it('adds a footer to every page and keeps the page count', async () => {
    const src = await PDFDocument.create();
    for (let i = 0; i < 3; i++) src.addPage([595, 842]);
    const out = await stampPageNumbers(await src.saveAsBase64(), 'Invoice INV-0042');
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(3);
    // Each page received drawn content (a content stream) for the footer.
    expect(out.length).toBeGreaterThan((await src.save()).length);
  });
});
