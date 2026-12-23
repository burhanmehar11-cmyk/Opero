import { makeWorkspace } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { deleteSavedText, listSavedTexts, saveSavedText } from './repo';

describe('saved texts', () => {
  it('keeps terms and payment methods apart and edits in place', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    const bank = await saveSavedText(db, ws.id, { kind: 'payment', title: 'Bank', body: 'IBAN …' });
    await saveSavedText(db, ws.id, { kind: 'terms', title: 'Standard', body: 'Payment within 14 days.' });
    expect((await listSavedTexts(db, ws.id, 'payment')).map((t) => t.title)).toEqual(['Bank']);
    await saveSavedText(db, ws.id, { kind: 'payment', title: 'Bank transfer', body: 'IBAN …' }, bank);
    expect((await listSavedTexts(db, ws.id, 'payment'))[0]!.title).toBe('Bank transfer');
    await deleteSavedText(db, ws.id, bank);
    expect(await listSavedTexts(db, ws.id, 'payment')).toEqual([]);
    await expect(saveSavedText(db, ws.id, { kind: 'terms', title: ' ', body: 'x' })).rejects.toThrow();
  });
});
