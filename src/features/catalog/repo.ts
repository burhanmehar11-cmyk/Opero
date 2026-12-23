import { z } from 'zod';

import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import type { ItemInput } from '@/features/documents/repo';
import { nowIso } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { isCurrencyCode } from '@/lib/money';
import { optionalText, parseInput } from '@/lib/validation';

/** Saved items and services, reused on any quote or invoice. Prices are in their own currency. */
export interface CatalogItem {
  id: string;
  workspace_id: string;
  name: string;
  details: string | null;
  unit: string | null;
  currency: string;
  unit_price_minor: number;
  tax_rate_bp: number;
  /** Private cost per unit. Never printed. */
  cost_minor: number | null;
  archived: 0 | 1;
  created_at: string;
  updated_at: string;
}

export const catalogInputSchema = z.object({
  name: z.string().trim().min(1, 'Name the item').max(200),
  details: optionalText(1000),
  unit: optionalText(20),
  currency: z.string().refine(isCurrencyCode, 'Invalid currency'),
  unit_price_minor: z.number().int().min(0),
  tax_rate_bp: z.number().int().min(0).max(10_000).optional(),
  cost_minor: z.number().int().min(0).nullable().optional(),
});
export type CatalogInput = z.input<typeof catalogInputSchema>;

export function listCatalog(db: Db, workspaceId: string, search = ''): Promise<CatalogItem[]> {
  const s = `%${search.trim().toLowerCase()}%`;
  return db.all<CatalogItem>(
    'SELECT * FROM catalog_items WHERE workspace_id = ? AND archived = 0 AND (lower(name) LIKE ? OR lower(coalesce(details, \'\')) LIKE ?) ORDER BY name COLLATE NOCASE',
    [workspaceId, s, s],
  );
}

export async function countCatalog(db: Db, workspaceId: string): Promise<number> {
  return (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM catalog_items WHERE workspace_id = ? AND archived = 0', [workspaceId]))?.n ?? 0;
}

export async function getCatalogItem(db: Db, workspaceId: string, id: string): Promise<CatalogItem | null> {
  return (await db.get<CatalogItem>('SELECT * FROM catalog_items WHERE workspace_id = ? AND id = ?', [workspaceId, id])) ?? null;
}

/** Same name and currency counts as the same item: saving it again updates the price. */
export async function saveCatalogItem(db: Db, workspaceId: string, input: CatalogInput, id?: string): Promise<string> {
  const v = parseInput(catalogInputSchema, input);
  const now = nowIso();
  let out = id ?? '';
  await db.transaction(async (tx) => {
    if (!out) {
      const dup = await tx.get<{ id: string }>('SELECT id FROM catalog_items WHERE workspace_id = ? AND archived = 0 AND lower(name) = lower(?) AND currency = ?', [workspaceId, v.name, v.currency]);
      out = dup?.id ?? '';
    }
    if (out) {
      const r = await tx.run(
        'UPDATE catalog_items SET name = ?, details = ?, unit = ?, currency = ?, unit_price_minor = ?, tax_rate_bp = ?, cost_minor = ?, updated_at = ? WHERE id = ? AND workspace_id = ?',
        [v.name, v.details ?? null, v.unit ?? null, v.currency, v.unit_price_minor, v.tax_rate_bp ?? 0, v.cost_minor ?? null, now, out, workspaceId],
      );
      if (!r.changes) throw new AppError('not_found', 'Item not found');
      return;
    }
    out = newId();
    await tx.run(
      'INSERT INTO catalog_items (id, workspace_id, name, details, unit, currency, unit_price_minor, tax_rate_bp, cost_minor, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [out, workspaceId, v.name, v.details ?? null, v.unit ?? null, v.currency, v.unit_price_minor, v.tax_rate_bp ?? 0, v.cost_minor ?? null, now, now],
    );
  });
  emitChange('catalog_items');
  return out;
}

/** Archived items disappear from the list; lines already on documents are unaffected. */
export async function archiveCatalogItem(db: Db, workspaceId: string, id: string): Promise<void> {
  await db.run('UPDATE catalog_items SET archived = 1, updated_at = ? WHERE id = ? AND workspace_id = ?', [nowIso(), id, workspaceId]);
  emitChange('catalog_items');
}

/** The line a saved item adds to a document. Price only when the currencies match. */
/** A saved item as a document line. `priced` is false when the currencies differ (no price is guessed). */
export function lineFromCatalog(item: CatalogItem, docCurrency: string): { line: ItemInput; priced: boolean } {
  const same = item.currency === docCurrency;
  return {
    line: {
      description: item.details ? `${item.name}\n${item.details}` : item.name,
      quantity_milli: 1000,
      unit_price_minor: same ? item.unit_price_minor : 0,
      tax_rate_bp: item.tax_rate_bp,
      cost_minor: same ? item.cost_minor : null,
      unit: item.unit,
    },
    priced: same,
  };
}
