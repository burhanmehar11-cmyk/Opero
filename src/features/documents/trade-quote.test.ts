import { createCustomer } from '@/features/customers/repo';
import { createTestDb } from '@/test/node-db';
import { makeWorkspace } from '@/test/fixtures';

import { formatMeasure, lineMeasure, measuredQuantity, measuredUnit } from './measure';
import { prefersWholeAmounts, renderDocumentHtml, richText } from './pdf-html';
import { addItem, businessSnapshot, convertQuoteToInvoice, createDraft, duplicateDocument, getDocument, issueDocument, updateDocumentLook, updateItem } from './repo';
import { hasSections, lineGroups, usedSections } from './sections';
import { cleanSpecs, parseSpecs, specsJson } from './specs';

describe('size-based lines', () => {
  it('works out areas and lengths in thousandths, half-up', () => {
    expect(measuredQuantity({ unit: 'ft', countMilli: 100_000, widthMilli: 7_000, heightMilli: 3_500 })).toBe(2_450_000);
    // 48 in × 60 in = 20 sq ft
    expect(measuredQuantity({ unit: 'in', countMilli: 1_000, widthMilli: 48_000, heightMilli: 60_000 })).toBe(20_000);
    // 600 mm × 900 mm = 0.54 m²
    expect(measuredQuantity({ unit: 'mm', countMilli: 1_000, widthMilli: 600_000, heightMilli: 900_000 })).toBe(540);
    // 3 pieces of 120 cm = 3.6 m
    expect(measuredQuantity({ unit: 'cm', countMilli: 3_000, widthMilli: 120_000, heightMilli: null })).toBe(3_600);
    // 1 in × 1 in = 0.00694 sq ft → 0.007
    expect(measuredQuantity({ unit: 'in', countMilli: 1_000, widthMilli: 1_000, heightMilli: 1_000 })).toBe(7);
    // No overflow on big inputs
    expect(measuredQuantity({ unit: 'ft', countMilli: 1_000_000_000, widthMilli: 1_000_000_000, heightMilli: 1_000_000_000 })).toBe(1e18 > Number.MAX_SAFE_INTEGER ? Number.MAX_SAFE_INTEGER : 1e18);
  });

  it('names the priced unit and explains the working', () => {
    expect(measuredUnit({ unit: 'in', heightMilli: 1 })).toBe('sq ft');
    expect(measuredUnit({ unit: 'cm', heightMilli: 1 })).toBe('m²');
    expect(measuredUnit({ unit: 'ft', heightMilli: null })).toBe('ft');
    expect(formatMeasure({ unit: 'ft', countMilli: 100_000, widthMilli: 7_000, heightMilli: 3_500 })).toBe('100 × 7 ft × 3.5 ft = 2450 sq ft');
    expect(formatMeasure({ unit: 'm', countMilli: 1_000, widthMilli: 2_500, heightMilli: null })).toBe('2.5 m');
    expect(formatMeasure({ unit: 'cm', countMilli: 1_000, widthMilli: 120_000, heightMilli: null })).toBe('120 cm = 1.2 m');
    expect(lineMeasure({ measure_unit: 'yd', measure_count_milli: 1, measure_width_milli: 1 })).toBeNull();
  });
});

describe('sections and specifications', () => {
  it('groups consecutive lines and sums their amounts', () => {
    const items = [{ section: null }, { section: 'Aluminium' }, { section: ' Aluminium ' }, { section: 'Glass' }, { section: 'Aluminium' }];
    const g = lineGroups(items, [100, 200, 300, 400, 500]);
    expect(g.map((x) => [x.title, x.indexes, x.subtotal])).toEqual([[null, [0], 100], ['Aluminium', [1, 2], 500], ['Glass', [3], 400], ['Aluminium', [4], 500]]);
    expect(hasSections([{ section: ' ' }])).toBe(false);
    expect(usedSections(items)).toEqual(['Aluminium', 'Glass']);
  });

  it('keeps only filled specification rows and tolerates bad JSON', () => {
    const clean = cleanSpecs([{ title: ' Aluminium ', rows: [{ label: 'Brand', value: ' Golden ' }, { label: '', value: '' }] }, { title: 'Empty', rows: [] }]);
    expect(clean).toEqual([{ title: 'Aluminium', rows: [{ label: 'Brand', value: 'Golden' }] }]);
    expect(parseSpecs(specsJson(clean))).toEqual(clean);
    expect(parseSpecs('{oops')).toEqual([]);
    expect(parseSpecs(JSON.stringify([{ title: 1 }]))).toEqual([]);
    expect(specsJson([])).toBeNull();
  });
});

describe('terms and amounts on the PDF', () => {
  it('turns dashes into bullets and bolds short labels, leaving times and links alone', () => {
    const html = richText('- Warranty: 12 months\n- Validity: 15 days\nMeet at 10:30 please\nhttps://example.com/pay');
    expect(html).toContain('<ul class="terms"><li><b>Warranty:</b> 12 months</li><li><b>Validity:</b> 15 days</li></ul>');
    expect(html).toContain('Meet at 10:30 please<br/>');
    expect(html).not.toContain('<b>https');
    expect(richText('<script>: x')).not.toContain('<script>');
  });

  it('prints whole rupees by default and keeps decimals when any amount has them', () => {
    expect(prefersWholeAmounts(null, 'PKR')).toBe(true);
    expect(prefersWholeAmounts(null, 'USD')).toBe(false);
    expect(prefersWholeAmounts('auto', 'USD')).toBe(true);
    expect(prefersWholeAmounts('always', 'PKR')).toBe(false);
  });
});

describe('a trade quotation end to end', () => {
  async function quote() {
    const db = await createTestDb();
    const ws = await makeWorkspace(db, { currency: 'PKR' });
    const c = await createCustomer(db, ws.id, { name: 'Sample Builders' });
    const id = await createDraft(db, ws, { type: 'quote', customerId: c.id }, { today: '2026-12-01' });
    await addItem(db, ws.id, id, { description: 'Aluminium windows and fixed frames', quantity_milli: 318_000, unit_price_minor: 90_400, unit: 'ft', section: 'Aluminium' });
    const glass = await addItem(db, ws.id, id, {
      description: 'Tempered door glass, 12 mm', quantity_milli: 1, unit_price_minor: 133_000, section: 'Glass',
      measure_unit: 'ft', measure_count_milli: 3_000, measure_width_milli: 3_500, measure_height_milli: 8_500,
    });
    await addItem(db, ws.id, id, { description: 'Installation / labour', quantity_milli: 1000, unit_price_minor: 3_822_000, section: 'Work' });
    await updateDocumentLook(db, ws.id, id, {
      specs: [{ title: 'Aluminium', rows: [{ label: 'Gauge', value: '1.6 mm / 100 mm section' }, { label: 'Colour', value: 'White or black' }] }],
      table_style: 'simple', section_subtotals: 1, sign_lines: 1,
    });
    return { db, ws, id, glass };
  }

  it('stores the size, works out quantity and unit, and totals exactly', async () => {
    const { db, id, glass } = await quote();
    const doc = (await getDocument(db, id))!;
    const g = doc.items.find((i) => i.id === glass)!;
    expect([g.quantity_milli, g.unit, g.section, g.measure_unit]).toEqual([89_250, 'sq ft', 'Glass', 'ft']);
    // 318 × 904 + 89.25 × 1330 + 38,220 = 287,472 + 118,702.50 + 38,220
    expect(doc.total_minor).toBe(28_747_200 + 11_870_250 + 3_822_000);
  });

  it('keeps the size when other fields change, and clears it on request', async () => {
    const { db, ws, id, glass } = await quote();
    await updateItem(db, ws.id, glass, { description: 'Tempered glass', quantity_milli: 5, unit_price_minor: 100_000 });
    let g = (await getDocument(db, id))!.items.find((i) => i.id === glass)!;
    expect([g.quantity_milli, g.unit, g.section]).toEqual([89_250, 'sq ft', 'Glass']);
    await updateItem(db, ws.id, glass, { description: 'Tempered glass', quantity_milli: 2_000, unit_price_minor: 100_000, unit: 'pcs', measure_unit: null, section: null });
    g = (await getDocument(db, id))!.items.find((i) => i.id === glass)!;
    expect([g.quantity_milli, g.unit, g.section, g.measure_unit, g.measure_width_milli]).toEqual([2_000, 'pcs', null, null, null]);
  });

  it('rejects a size without pieces or width', async () => {
    const { db, ws, id } = await quote();
    await expect(addItem(db, ws.id, id, { description: 'x', quantity_milli: 1, unit_price_minor: 1, measure_unit: 'm' })).rejects.toThrow('Enter the pieces and the size');
  });

  it('prints specifications, sections, subtotals, the working, whole rupees and signature lines', async () => {
    const { db, ws, id } = await quote();
    const doc = (await getDocument(db, id))!;
    const html = renderDocumentHtml({ doc, business: businessSnapshot(ws), customer: { name: 'Sample Builders' } as never, locale: 'en-PK', today: '2026-12-01' });
    for (const s of ['class="spec-title">Aluminium<', '1.6 mm / 100 mm section', 'class="sec"', '>Glass<', 'Subtotal · Glass', '3 × 3.5 ft × 8.5 ft = 89.25 sq ft × Rs', '318 ft × Rs', 'Prepared by', 'Client acceptance', 'Sample Builders']) expect(html).toContain(s);
    // 118,702.50 has paisa, so every amount keeps two decimals
    expect(html).toContain('118,702.50');
    expect(html).not.toContain('>Qty<');
    await updateItem(db, ws.id, doc.items[1]!.id, { description: 'Tempered door glass', quantity_milli: 1, unit_price_minor: 133_200 });
    const whole = renderDocumentHtml({ doc: (await getDocument(db, id))!, business: businessSnapshot(ws), customer: null, locale: 'en-PK', today: '2026-12-01' });
    expect(whole).toContain('Rs 118,881<');
    expect(whole).not.toMatch(/Rs [\d,]+\.00/);
    const kept = renderDocumentHtml({ doc: (await getDocument(db, id))!, business: businessSnapshot(ws), customer: null, locale: 'en-PK', today: '2026-12-01', amountDecimals: 'always' });
    expect(kept).toContain('Rs 118,881.00');
  });

  it('carries specs, sections and sizes to copies and to the invoice', async () => {
    const { db, ws, id } = await quote();
    const copy = (await getDocument(db, await duplicateDocument(db, ws, id, { today: '2026-12-02' })))!;
    expect([copy.table_style, copy.section_subtotals, copy.sign_lines]).toEqual(['simple', 1, 1]);
    expect(parseSpecs(copy.specs)[0]!.rows).toHaveLength(2);
    expect(copy.items.map((i) => i.section)).toEqual(['Aluminium', 'Glass', 'Work']);
    expect(copy.items[1]!.measure_height_milli).toBe(8_500);
    await issueDocument(db, ws, id);
    const inv = (await getDocument(db, await convertQuoteToInvoice(db, ws, id, { today: '2026-12-03' })))!;
    expect(inv.total_minor).toBe(copy.total_minor);
    expect(inv.items[1]!.quantity_milli).toBe(89_250);
    await expect(updateDocumentLook(db, ws.id, id, { specs: [] })).rejects.toThrow('Issued documents');
  });
});
