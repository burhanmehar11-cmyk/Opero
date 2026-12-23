import { createCustomer } from '@/features/customers/repo';
import { setSetting } from '@/features/settings/repo';
import { createSignature, deleteSignature, getDefaultSignature, listSignatures, setDefaultSignature } from '@/features/signatures/repo';
import { AppError } from '@/lib/errors';
import { makeWorkspace, TODAY } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { parseCustomFields, renderDocumentHtml } from './pdf-html';
import { businessSnapshot, convertQuoteToInvoice, createDraft, duplicateDocument, getDocument, issueDocument, recordPayment, signByClient, updateDocumentLook } from './repo';
import { sampleBusiness, sampleDocument, SAMPLE_CUSTOMER } from './sample-document';
import { accentHex, canUseLook, FREE_TEMPLATES, getTemplate, resolveLook, TEMPLATE_CATEGORIES, TEMPLATES, templatesIn } from './templates';

const STROKES = JSON.stringify({ w: 300, h: 100, paths: ['M10 50 Q40 10 80 60 L120 40'] });

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db);
  const c = await createCustomer(db, ws.id, { name: 'Sarah Malik' });
  const draft = () => createDraft(db, ws, { type: 'invoice', customerId: c.id, items: [{ description: 'Kitchen fit', quantity_milli: 1000, unit_price_minor: 50_000 }] }, { today: TODAY });
  return { db, ws, c, draft };
}

describe('template catalogue', () => {
  it('has 24 templates, four per style, one free in each', () => {
    expect(TEMPLATES).toHaveLength(24);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(24);
    for (const c of TEMPLATE_CATEGORIES) {
      expect(templatesIn(c.id)).toHaveLength(4);
      expect(templatesIn(c.id).filter((t) => !t.pro)).toHaveLength(1);
    }
    expect(FREE_TEMPLATES).toHaveLength(6);
  });

  it('renders every template with the same totals and no private data', () => {
    for (const t of TEMPLATES) {
      const doc = { ...sampleDocument({ currency: 'USD', today: TODAY }), private_note: 'SECRET margin note' };
      const html = renderDocumentHtml({ doc, business: sampleBusiness('Northwind'), customer: SAMPLE_CUSTOMER, locale: 'en-US', today: TODAY, look: { templateId: t.id } });
      expect(html).toContain(`tpl-${t.id}`);
      expect(html).toContain('$1,920.00');
      expect(html).not.toContain('SECRET');
    }
  });

  it('free plan: free templates in their own colour only', () => {
    const free = getTemplate('classic');
    const pro = getTemplate('pro-gold');
    expect(canUseLook(free, accentHex(free.accent), false)).toBe(true);
    expect(canUseLook(free, '#B91C1C', false)).toBe(false);
    expect(canUseLook(pro, accentHex(pro.accent), false)).toBe(false);
    expect(canUseLook(pro, '#B91C1C', true)).toBe(true);
  });

  it('old issued documents keep the classic look; drafts follow the default', () => {
    expect(resolveLook({ status: 'issued', template_id: null, accent_color: null }, { templateId: 'pro-gold' }).template.id).toBe('classic');
    expect(resolveLook({ status: 'draft', template_id: null, accent_color: null }, { templateId: 'pro-gold', accent: '#0F766E' })).toEqual({ template: getTemplate('pro-gold'), accent: '#0F766E' });
    expect(resolveLook({ status: 'draft', template_id: 'geo-arrow', accent_color: null }, { templateId: 'pro-gold', accent: '#0F766E' }).accent).toBe(accentHex('emerald'));
  });
});

describe('document look', () => {
  it('freezes the default template and colour when issued', async () => {
    const { db, ws, draft } = await setup();
    await setSetting(db, 'documentTemplate', 'color-teal');
    await setSetting(db, 'documentAccent', '#7E22CE');
    const id = await draft();
    expect((await getDocument(db, id))!.template_id).toBeNull();
    await issueDocument(db, ws, id);
    const d = (await getDocument(db, id))!;
    expect([d.template_id, d.accent_color]).toEqual(['color-teal', '#7E22CE']);
    await setSetting(db, 'documentTemplate', 'simple-clean');
    expect(resolveLook((await getDocument(db, id))!, { templateId: 'simple-clean' }).template.id).toBe('color-teal');
  });

  it('only the PAID stamp and private note change after issue', async () => {
    const { db, ws, draft } = await setup();
    const id = await draft();
    await updateDocumentLook(db, ws.id, id, { template_id: 'geo-arrow', head_note: '  Thanks!  ', custom_fields: [{ label: 'PO', value: '7781' }] });
    let d = (await getDocument(db, id))!;
    expect([d.template_id, d.head_note, parseCustomFields(d.custom_fields)]).toEqual(['geo-arrow', 'Thanks!', [{ label: 'PO', value: '7781' }]]);
    await issueDocument(db, ws, id);
    await expect(updateDocumentLook(db, ws.id, id, { template_id: 'classic' })).rejects.toBeInstanceOf(AppError);
    await updateDocumentLook(db, ws.id, id, { show_paid_stamp: 0, private_note: 'Paid late last time' });
    d = (await getDocument(db, id))!;
    expect([d.show_paid_stamp, d.private_note, d.template_id]).toEqual([0, 'Paid late last time', 'geo-arrow']);
    await expect(updateDocumentLook(db, ws.id, id, { template_id: 'nope' })).rejects.toBeInstanceOf(AppError);
  });

  it('prints PAID only once recorded payments cover the total', async () => {
    const { db, ws, draft } = await setup();
    const id = await draft();
    await issueDocument(db, ws, id);
    const html = async () => renderDocumentHtml({ doc: (await getDocument(db, id))!, business: businessSnapshot(ws), customer: null, locale: 'en-US', today: TODAY });
    await recordPayment(db, ws.id, id, { amount_minor: 20_000, paid_on: TODAY });
    expect(await html()).not.toContain('class="stamp"');
    await recordPayment(db, ws.id, id, { amount_minor: 30_000, paid_on: TODAY });
    expect(await html()).toContain('class="stamp"');
    await updateDocumentLook(db, ws.id, id, { show_paid_stamp: 0 });
    expect(await html()).not.toContain('class="stamp"');
  });

  it('copies the look to duplicates and converted invoices, never the client signature', async () => {
    const { db, ws, c } = await setup();
    const q = await createDraft(db, ws, { type: 'quote', customerId: c.id, items: [{ description: 'Roof', quantity_milli: 1000, unit_price_minor: 90_000 }] }, { today: TODAY });
    await updateDocumentLook(db, ws.id, q, { template_id: 'creative-wave', accent_color: '#be185d', foot_note: 'See you soon' });
    await issueDocument(db, ws, q);
    await signByClient(db, ws.id, q, { strokes: STROKES, name: 'Sarah Malik' });
    const signed = (await getDocument(db, q))!;
    expect([signed.client_signed_name, !!signed.client_signed_at]).toEqual(['Sarah Malik', true]);
    for (const copy of [await duplicateDocument(db, ws, q, { today: TODAY }), await convertQuoteToInvoice(db, ws, q, { today: TODAY })]) {
      const d = (await getDocument(db, copy))!;
      expect([d.template_id, d.accent_color, d.foot_note, d.client_signature]).toEqual(['creative-wave', '#BE185D', 'See you soon', null]);
    }
    expect(renderDocumentHtml({ doc: signed, business: businessSnapshot(ws), customer: null, locale: 'en-US', today: TODAY })).toContain('Client signature · Sarah Malik');
  });
});

describe('signatures', () => {
  it('first is default, signs new drafts, and is kept while on issued documents', async () => {
    const { db, ws, draft } = await setup();
    const a = await createSignature(db, ws.id, { strokes: { w: 300, h: 100, paths: ['M1 1 L50 50'] } });
    const b = await createSignature(db, ws.id, { imageUri: 'file:///sig.png' });
    expect((await getDefaultSignature(db, ws.id))!.id).toBe(a);
    const id = await draft();
    expect((await getDocument(db, id))!.signature_id).toBe(a);
    await issueDocument(db, ws, id);
    await expect(deleteSignature(db, ws.id, a)).rejects.toBeInstanceOf(AppError);
    await setDefaultSignature(db, ws.id, b);
    expect((await getDefaultSignature(db, ws.id))!.id).toBe(b);
    const later = await draft();
    await deleteSignature(db, ws.id, b);
    expect((await getDocument(db, later))!.signature_id).toBeNull();
    expect((await listSignatures(db, ws.id)).map((s) => [s.id, s.is_default])).toEqual([[a, 1]]);
    await expect(createSignature(db, ws.id, { strokes: { w: 10, h: 10, paths: [] } })).rejects.toBeInstanceOf(AppError);
  });
});
