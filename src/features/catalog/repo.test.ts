import { addItem, createDraft, getDocument } from '@/features/documents/repo';
import { makeWorkspace } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { archiveCatalogItem, countCatalog, lineFromCatalog, listCatalog, saveCatalogItem } from './repo';

describe('saved items', () => {
  it('saves, finds, updates by name and archives', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    const id = await saveCatalogItem(db, ws.id, { name: 'Logo design', details: '3 concepts', currency: 'USD', unit_price_minor: 45_000, cost_minor: 10_000 });
    await saveCatalogItem(db, ws.id, { name: 'Hourly support', unit: 'hour', currency: 'USD', unit_price_minor: 6_000 });
    expect((await listCatalog(db, ws.id, 'concepts')).map((i) => i.id)).toEqual([id]);
    expect(await saveCatalogItem(db, ws.id, { name: 'logo design', currency: 'USD', unit_price_minor: 50_000 })).toBe(id);
    expect((await listCatalog(db, ws.id)).find((i) => i.id === id)!.unit_price_minor).toBe(50_000);
    await archiveCatalogItem(db, ws.id, id);
    expect(await countCatalog(db, ws.id)).toBe(1);
  });

  it('never guesses a price in another currency', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    await saveCatalogItem(db, ws.id, { name: 'Logo design', currency: 'USD', unit_price_minor: 45_000, cost_minor: 9_000 });
    const [item] = await listCatalog(db, ws.id);
    expect(lineFromCatalog(item!, 'USD')).toMatchObject({ line: { unit_price_minor: 45_000, cost_minor: 9_000 }, priced: true });
    expect(lineFromCatalog(item!, 'EUR')).toMatchObject({ line: { unit_price_minor: 0, cost_minor: null }, priced: false });
  });

  it('adds a saved item to a draft as a line', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    await saveCatalogItem(db, ws.id, { name: 'Hosting', unit: 'month', currency: 'USD', unit_price_minor: 2_000 });
    const [item] = await listCatalog(db, ws.id);
    const doc = await createDraft(db, ws, { type: 'invoice', currency: 'USD' }, { today: '2026-12-01' });
    const id = await addItem(db, ws.id, doc, lineFromCatalog(item!, 'USD').line);
    const d = await getDocument(db, doc);
    expect(d!.items.find((i) => i.id === id)).toMatchObject({ description: 'Hosting', unit: 'month', unit_price_minor: 2_000 });
    expect(d!.total_minor).toBe(2_000);
  });
});
