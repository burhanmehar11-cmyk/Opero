import { z } from 'zod';

import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import { isValidTimeZone, nowIso } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { isCurrencyCode } from '@/lib/money';
import { optionalEmail, optionalHttpsUrl, optionalText as text, parseInput as parse } from '@/lib/validation';

export interface Workspace {
  id: string;
  name: string;
  business_type: string | null;
  owner_name: string | null;
  currency: string;
  locale: string;
  timezone: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  tax_id: string | null;
  default_tax_rate_bp: number;
  payment_terms_days: number;
  quote_validity_days: number;
  payment_instructions: string | null;
  /** The owner's own payment page (Stripe, PayPal, Wise…). Opero never handles the money. */
  payment_link: string | null;
  document_footer: string | null;
  logo_uri: string | null;
  website: string | null;
  /** How the tax number is named on documents ("VAT", "GSTIN", "NTN"…). Never a rate. */
  tax_label: string | null;
  license_number: string | null;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

export const BUSINESS_TYPES = [
  'Freelancer',
  'Consultant',
  'Designer / Creative',
  'Developer / IT',
  'Trades & repairs',
  'Construction & installation',
  'Cleaning & home services',
  'Health & wellness',
  'Coaching & training',
  'Photography & video',
  'Other services',
] as const;

export const workspaceInputSchema = z.object({
  name: z.string().trim().min(1, 'Business name is required').max(120),
  business_type: text(),
  owner_name: text(),
  currency: z.string().refine(isCurrencyCode, 'Choose a currency'),
  locale: z.string().min(2).max(35),
  timezone: z.string().refine(isValidTimeZone, 'Unknown time zone'),
  email: optionalEmail,
  phone: text(),
  address: text(),
  tax_id: text(),
  default_tax_rate_bp: z.number().int().min(0).max(10000).optional(),
  payment_terms_days: z.number().int().min(0).max(365).optional(),
  quote_validity_days: z.number().int().min(0).max(365).optional(),
  payment_instructions: text(),
  payment_link: optionalHttpsUrl,
  document_footer: text(),
  logo_uri: text(),
  website: text(),
  tax_label: text(),
  license_number: text(),
  is_demo: z.boolean().optional(),
});

export type WorkspaceInput = z.input<typeof workspaceInputSchema>;

export async function getWorkspace(db: Db): Promise<Workspace | null> {
  return db.get<Workspace>('SELECT * FROM workspaces ORDER BY created_at LIMIT 1');
}

export async function createWorkspace(db: Db, input: WorkspaceInput): Promise<Workspace> {
  const v = parse(workspaceInputSchema, input);
  const id = newId();
  const now = nowIso();
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO workspaces (id, name, business_type, owner_name, currency, locale, timezone, email, phone, address, tax_id,
        default_tax_rate_bp, payment_terms_days, quote_validity_days, payment_instructions, payment_link, document_footer, logo_uri, website, tax_label, license_number, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, v.name, v.business_type ?? null, v.owner_name ?? null, v.currency, v.locale, v.timezone,
        v.email ?? null, v.phone ?? null, v.address ?? null, v.tax_id ?? null,
        v.default_tax_rate_bp ?? 0, v.payment_terms_days ?? 14, v.quote_validity_days ?? 30,
        v.payment_instructions ?? null, v.payment_link ?? null, v.document_footer ?? null, v.logo_uri ?? null,
        v.website ?? null, v.tax_label ?? null, v.license_number ?? null, v.is_demo ? 1 : 0, now, now,
      ],
    );
    await tx.run(
      "INSERT INTO document_counters (workspace_id, type, prefix, next_number) VALUES (?, 'quote', 'Q-', 1), (?, 'invoice', 'INV-', 1)",
      [id, id],
    );
  });
  emitChange('workspaces');
  return (await db.get<Workspace>('SELECT * FROM workspaces WHERE id = ?', [id]))!;
}

const UPDATABLE = [
  'name', 'business_type', 'owner_name', 'currency', 'locale', 'timezone', 'email', 'phone', 'address',
  'tax_id', 'default_tax_rate_bp', 'payment_terms_days', 'quote_validity_days', 'payment_instructions',
  'payment_link', 'document_footer', 'logo_uri', 'website', 'tax_label', 'license_number',
] as const;

/**
 * Updates the business profile. Issued documents keep their own snapshots, so this never
 * changes a document that has already been issued.
 */
export async function updateWorkspace(db: Db, id: string, patch: Partial<WorkspaceInput>): Promise<Workspace> {
  const current = await db.get<Workspace>('SELECT * FROM workspaces WHERE id = ?', [id]);
  if (!current) throw new AppError('not_found', 'Workspace not found');
  const merged = { ...current, is_demo: !!current.is_demo, ...patch };
  const v = parse(workspaceInputSchema, merged);
  const sets = UPDATABLE.map((k) => `${k} = ?`).join(', ');
  const values = UPDATABLE.map((k) => (v[k] ?? null) as string | number | null);
  await db.run(`UPDATE workspaces SET ${sets}, updated_at = ? WHERE id = ?`, [...values, nowIso(), id]);
  emitChange('workspaces');
  return (await db.get<Workspace>('SELECT * FROM workspaces WHERE id = ?', [id]))!;
}

export async function getCounterPrefixes(db: Db, workspaceId: string) {
  const rows = await db.all<{ type: 'quote' | 'invoice'; prefix: string; next_number: number }>(
    'SELECT type, prefix, next_number FROM document_counters WHERE workspace_id = ?',
    [workspaceId],
  );
  return Object.fromEntries(rows.map((r) => [r.type, r])) as Record<'quote' | 'invoice', (typeof rows)[number]>;
}

export async function setCounterPrefix(db: Db, workspaceId: string, type: 'quote' | 'invoice', prefix: string) {
  const p = prefix.trim();
  if (!/^[A-Za-z0-9\-_/]{0,12}$/.test(p)) {
    throw new AppError('validation', 'Prefix can use letters, numbers, - _ / (max 12)');
  }
  await db.run('UPDATE document_counters SET prefix = ? WHERE workspace_id = ? AND type = ?', [p, workspaceId, type]);
  emitChange('workspaces');
}
