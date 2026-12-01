import { createTestDb } from '@/test/node-db';
import { makeWorkspace } from '@/test/fixtures';

import { addNote, createCustomer, findCustomersByName, listCustomers, listNotes, setCustomerArchived } from './repo';

describe('customers', () => {
  it('creates, searches and archives', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    const sarah = await createCustomer(db, ws.id, { name: 'Sarah Lee', company: 'Acme Ltd' });
    await createCustomer(db, ws.id, { name: 'Tom Ruiz', email: '' });
    expect((await listCustomers(db, ws.id, { search: 'acme' })).map((c) => c.name)).toEqual(['Sarah Lee']);
    expect((await listCustomers(db, ws.id, { search: '100%' }))).toHaveLength(0);
    await setCustomerArchived(db, ws.id, sarah.id, true);
    expect((await listCustomers(db, ws.id)).map((c) => c.name)).toEqual(['Tom Ruiz']);
    expect((await listCustomers(db, ws.id, { archivedOnly: true })).map((c) => c.name)).toEqual(['Sarah Lee']);
  });

  it('never invents contact details: blanks stay null', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    const c = await createCustomer(db, ws.id, { name: 'Sarah', email: '', phone: '  ' });
    expect(c.email).toBeNull();
    expect(c.phone).toBeNull();
  });

  it('validates emails', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    await expect(createCustomer(db, ws.id, { name: 'X', email: 'not-an-email' })).rejects.toThrow(/valid email/);
    await expect(createCustomer(db, ws.id, { name: '  ' })).rejects.toThrow(/Name is required/);
  });

  it('matches names for the assistant: full name, first name, ambiguity', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    await createCustomer(db, ws.id, { name: 'John Carter' });
    await createCustomer(db, ws.id, { name: 'John Smith' });
    await createCustomer(db, ws.id, { name: 'Sarah Lee', company: 'Acme' });
    expect((await findCustomersByName(db, ws.id, 'john'))).toHaveLength(2);
    expect((await findCustomersByName(db, ws.id, 'John Smith')).map((c) => c.name)).toEqual(['John Smith']);
    expect((await findCustomersByName(db, ws.id, 'sarah')).map((c) => c.name)).toEqual(['Sarah Lee']);
    expect((await findCustomersByName(db, ws.id, 'acme')).map((c) => c.name)).toEqual(['Sarah Lee']);
    expect(await findCustomersByName(db, ws.id, 'Zed')).toHaveLength(0);
  });

  it('keeps notes newest first', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    const c = await createCustomer(db, ws.id, { name: 'Sarah' });
    await addNote(db, ws.id, c.id, 'First');
    await new Promise((r) => setTimeout(r, 5));
    await addNote(db, ws.id, c.id, 'Second');
    expect((await listNotes(db, c.id)).map((n) => n.body)).toEqual(['Second', 'First']);
  });
});
