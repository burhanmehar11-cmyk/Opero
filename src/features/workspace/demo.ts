import type { Db } from '@/db/types';
import { addNote, createCustomer } from '@/features/customers/repo';
import { createDraft, issueDocument, markSent, recordPayment } from '@/features/documents/repo';
import { createTask } from '@/features/tasks/repo';
import { addDaysLocal, todayLocal, zonedInstant, parseLocalDate } from '@/lib/dates';

import { createWorkspace, type Workspace, type WorkspaceInput } from './repo';

/**
 * Clearly labelled sample data for exploring the app. Every sample customer is prefixed
 * "Sample ·" and the workspace is flagged is_demo so the UI shows a banner.
 */
export async function createDemoWorkspace(db: Db, base: Pick<WorkspaceInput, 'currency' | 'locale' | 'timezone'>): Promise<Workspace> {
  const ws = await createWorkspace(db, {
    ...base,
    name: 'Sample Studio',
    owner_name: 'Alex Morgan',
    business_type: 'Designer / Creative',
    email: 'hello@example.com',
    payment_instructions: 'Bank transfer — account details on request (sample).',
    payment_terms_days: 14,
    is_demo: true,
  });
  const today = todayLocal(ws.timezone);
  const at = (days: number, hour: number) => {
    const { year, month, day } = parseLocalDate(addDaysLocal(today, days));
    return zonedInstant(ws.timezone, year, month, day, hour, 0).toISOString();
  };
  const maya = await createCustomer(db, ws.id, { name: 'Sample · Maya Chen', company: 'Bloom Florists', email: 'maya@example.com' });
  const omar = await createCustomer(db, ws.id, { name: 'Sample · Omar Haddad', company: 'Haddad Legal' });
  const lena = await createCustomer(db, ws.id, { name: 'Sample · Lena Ortiz' });
  await addNote(db, ws.id, maya.id, 'Prefers calls before 11am. Wants spring campaign visuals by March.');

  const inv1 = await createDraft(db, ws, { type: 'invoice', customerId: maya.id, title: 'Brand refresh', items: [
    { description: 'Logo refinement', quantity_milli: 1000, unit_price_minor: 60000 },
    { description: 'Stationery set', quantity_milli: 1000, unit_price_minor: 25000 },
  ], issueDate: addDaysLocal(today, -20) }, { today });
  await issueDocument(db, ws, inv1);
  await markSent(db, ws.id, inv1);

  const inv2 = await createDraft(db, ws, { type: 'invoice', customerId: omar.id, title: 'Website maintenance', items: [
    { description: 'Monthly maintenance', quantity_milli: 1000, unit_price_minor: 35000 },
  ], issueDate: addDaysLocal(today, -5) }, { today });
  await issueDocument(db, ws, inv2);
  await recordPayment(db, ws.id, inv2, { amount_minor: 15000, paid_on: today, method: 'Bank transfer' });

  const q1 = await createDraft(db, ws, { type: 'quote', customerId: lena.id, title: 'Event photography', items: [
    { description: 'Half-day shoot', quantity_milli: 1000, unit_price_minor: 48000 },
    { description: 'Edited images', quantity_milli: 40000, unit_price_minor: 500 },
  ] }, { today });
  await issueDocument(db, ws, q1);

  await createTask(db, ws.id, { title: 'Call Maya about the overdue invoice', customer_id: maya.id, due_at: at(-1, 10), priority: 'high' });
  await createTask(db, ws.id, { title: 'Follow up on photography quote', customer_id: lena.id, document_id: q1, due_at: at(2, 9) });
  await createTask(db, ws.id, { title: 'Prepare portfolio update', due_at: at(5, 14), priority: 'low' });
  return ws;
}
