import { setSetting } from '@/features/settings/repo';
import { makeWorkspace } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { renderDocumentHtml } from './pdf-html';
import { PDF_LABELS } from './pdf-labels';
import { addItem, businessSnapshot, createDraft, DOCUMENT_LANGUAGES, getDocument, issueDocument, updateDocumentLook, updateDraft } from './repo';

describe('document fields on the PDF', () => {
  it('prints PO number, shipping, units and line discounts, in the chosen language', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db, { currency: 'EUR', website: 'example.com', tax_label: 'USt-IdNr.', tax_id: 'DE123' });
    const id = await createDraft(db, ws, { type: 'invoice' }, { today: '2026-12-01' });
    await addItem(db, ws.id, id, { description: 'Beratung', quantity_milli: 2000, unit_price_minor: 10_000, unit: 'Std.', discount_type: 'percent', discount_value: 1000 });
    await updateDraft(db, ws.id, id, { po_number: 'PO-77', shipping_minor: 1_500 });
    await updateDocumentLook(db, ws.id, id, { language: 'de', font_size: 'l' });
    const doc = (await getDocument(db, id))!;
    expect(doc.total_minor).toBe(18_000 + 1_500);
    const html = renderDocumentHtml({ doc, business: businessSnapshot(ws), customer: null, locale: 'de-DE', today: '2026-12-01' });
    for (const word of ['Rechnung', 'Bestellnummer', 'PO-77', 'Versand', 'Gesamt', 'Std.', 'Rabatt', 'USt-IdNr.: DE123', 'example.com', 'ENTWURF', 'font-size: 12pt']) expect(html).toContain(word);
    expect(html).not.toContain('Subtotal<');
  });

  it('applies the default language to new drafts and freezes the look when issued', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    await setSetting(db, 'documentLanguage', 'fr');
    const id = await createDraft(db, ws, { type: 'invoice', items: [{ description: 'x', quantity_milli: 1000, unit_price_minor: 100 }] }, { today: '2026-12-01' });
    expect((await getDocument(db, id))!.language).toBe('fr');
    const c = await db.get<{ id: string }>('SELECT id FROM customers LIMIT 1');
    if (c) await updateDraft(db, ws.id, id, { customer_id: c.id });
    await db.run("INSERT INTO customers (id, workspace_id, name, created_at, updated_at) VALUES ('c1', ?, 'Ana', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')", [ws.id]);
    await updateDraft(db, ws.id, id, { customer_id: 'c1' });
    await issueDocument(db, ws, id);
    await expect(updateDocumentLook(db, ws.id, id, { language: 'de' })).rejects.toThrow();
    expect((await getDocument(db, id))!.language).toBe('fr');
  });

  it('has every label in every language', () => {
    const keys = Object.keys(PDF_LABELS.en).sort();
    for (const l of DOCUMENT_LANGUAGES) expect(Object.keys(PDF_LABELS[l]).sort()).toEqual(keys);
  });
});
