/**
 * Tiny change bus: repositories announce which tables they wrote, and live queries
 * subscribed to those tables re-run. Keeps the UI reactive without a server cache layer.
 */
export type Table =
  | 'workspaces'
  | 'customers'
  | 'customer_notes'
  | 'tasks'
  | 'documents'
  | 'document_items'
  | 'payment_records'
  | 'activity_events'
  | 'assistant_requests'
  | 'app_settings'
  | 'expenses'
  | 'recurring_invoices'
  | 'signatures'
  | 'catalog_items'
  | 'document_attachments' | 'saved_texts';

type Listener = (tables: ReadonlySet<Table>) => void;
const listeners = new Set<Listener>();

export function emitChange(...tables: Table[]): void {
  const set = new Set(tables);
  listeners.forEach((l) => l(set));
}

export function onChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const ALL_TABLES: Table[] = [
  'workspaces', 'customers', 'customer_notes', 'tasks', 'documents', 'document_items',
  'payment_records', 'activity_events', 'assistant_requests', 'app_settings', 'expenses', 'recurring_invoices',
  'signatures', 'catalog_items', 'document_attachments', 'saved_texts',
];
