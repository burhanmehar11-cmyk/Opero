import type { Db, SqlValue } from '@/db/types';
import { likePattern } from '@/lib/validation';

export type SearchKind = 'customer' | 'note' | 'task' | 'document';

export interface SearchResult {
  kind: SearchKind;
  id: string;
  /** Record to open (notes open their customer). */
  target: string;
  title: string;
  snippet: string | null;
  customer_name: string | null;
  date: string;
}

export interface SearchOptions {
  customerId?: string;
  /** Inclusive ISO date (YYYY-MM-DD) bounds on the record's date. */
  from?: string;
  to?: string;
  kinds?: SearchKind[];
  limit?: number;
}

function snippetAround(text: string | null, q: string, radius = 60): string | null {
  if (!text) return null;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text.slice(0, radius * 2);
  const start = Math.max(0, i - radius);
  return `${start > 0 ? '…' : ''}${text.slice(start, i + q.length + radius)}${i + q.length + radius < text.length ? '…' : ''}`;
}

/**
 * Plain keyword search over customers, notes, tasks and documents (number, title, notes,
 * line items). Results always link to real records — nothing is generated.
 */
export async function searchRecords(db: Db, workspaceId: string, query: string, opts: SearchOptions = {}): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const p = likePattern(q);
  const kinds = new Set(opts.kinds ?? ['customer', 'note', 'task', 'document']);
  const limit = opts.limit ?? 50;
  const results: SearchResult[] = [];
  const dateFilter = (col: string, params: SqlValue[]) => {
    let sql = '';
    if (opts.from) {
      sql += ` AND substr(${col}, 1, 10) >= ?`;
      params.push(opts.from);
    }
    if (opts.to) {
      sql += ` AND substr(${col}, 1, 10) <= ?`;
      params.push(opts.to);
    }
    return sql;
  };
  const customerFilter = (col: string, params: SqlValue[]) => {
    if (!opts.customerId) return '';
    params.push(opts.customerId);
    return ` AND ${col} = ?`;
  };

  if (kinds.has('customer')) {
    const params: SqlValue[] = [workspaceId, p, p, p, p, p];
    const sql = `SELECT id, name, company, email, phone, address, created_at FROM customers
      WHERE workspace_id = ? AND (name LIKE ? ESCAPE '\\' OR company LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR address LIKE ? ESCAPE '\\')
      ${customerFilter('id', params)}${dateFilter('created_at', params)} ORDER BY name LIMIT ${limit}`;
    for (const r of await db.all<{ id: string; name: string; company: string | null; email: string | null; created_at: string }>(sql, params)) {
      results.push({ kind: 'customer', id: r.id, target: r.id, title: r.name, snippet: [r.company, r.email].filter(Boolean).join(' · ') || null, customer_name: r.name, date: r.created_at });
    }
  }
  if (kinds.has('note')) {
    const params: SqlValue[] = [workspaceId, p];
    const sql = `SELECT n.id, n.body, n.customer_id, n.created_at, c.name AS customer_name FROM customer_notes n JOIN customers c ON c.id = n.customer_id
      WHERE n.workspace_id = ? AND n.body LIKE ? ESCAPE '\\'${customerFilter('n.customer_id', params)}${dateFilter('n.created_at', params)} ORDER BY n.created_at DESC LIMIT ${limit}`;
    for (const r of await db.all<{ id: string; body: string; customer_id: string; created_at: string; customer_name: string }>(sql, params)) {
      results.push({ kind: 'note', id: r.id, target: r.customer_id, title: `Note · ${r.customer_name}`, snippet: snippetAround(r.body, q), customer_name: r.customer_name, date: r.created_at });
    }
  }
  if (kinds.has('task')) {
    const params: SqlValue[] = [workspaceId, p, p];
    const sql = `SELECT t.id, t.title, t.notes, t.status, COALESCE(t.due_at, t.created_at) AS d, c.name AS customer_name FROM tasks t LEFT JOIN customers c ON c.id = t.customer_id
      WHERE t.workspace_id = ? AND (t.title LIKE ? ESCAPE '\\' OR t.notes LIKE ? ESCAPE '\\')${customerFilter('t.customer_id', params)}${dateFilter('COALESCE(t.due_at, t.created_at)', params)} ORDER BY d DESC LIMIT ${limit}`;
    for (const r of await db.all<{ id: string; title: string; notes: string | null; status: string; d: string; customer_name: string | null }>(sql, params)) {
      results.push({ kind: 'task', id: r.id, target: r.id, title: r.title, snippet: r.status === 'done' ? 'Completed' : snippetAround(r.notes, q), customer_name: r.customer_name, date: r.d });
    }
  }
  if (kinds.has('document')) {
    const params: SqlValue[] = [workspaceId, p, p, p, p, p];
    const sql = `SELECT DISTINCT d.id, d.type, d.number, d.title, d.status, d.issue_date, c.name AS customer_name FROM documents d
      LEFT JOIN customers c ON c.id = d.customer_id
      LEFT JOIN document_items i ON i.document_id = d.id
      WHERE d.workspace_id = ? AND (d.number LIKE ? ESCAPE '\\' OR d.title LIKE ? ESCAPE '\\' OR d.notes LIKE ? ESCAPE '\\' OR i.description LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')
      ${customerFilter('d.customer_id', params)}${dateFilter('d.issue_date', params)} ORDER BY d.issue_date DESC LIMIT ${limit}`;
    for (const r of await db.all<{ id: string; type: string; number: string | null; title: string | null; status: string; issue_date: string; customer_name: string | null }>(sql, params)) {
      const label = r.type === 'quote' ? 'Quote' : 'Invoice';
      results.push({ kind: 'document', id: r.id, target: r.id, title: `${label} ${r.number ?? '(draft)'}`, snippet: r.title, customer_name: r.customer_name, date: r.issue_date });
    }
  }
  return results.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit);
}
