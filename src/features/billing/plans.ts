import type { Db } from '@/db/types';
import { countActiveCustomers } from '@/features/customers/repo';
import { countIssuedInPeriod, periodKey } from '@/features/documents/repo';
import { zonedParts, type LocalDate } from '@/lib/dates';

/**
 * Plan definitions. Prices and limits are hypotheses (docs/PRODUCT.md) and configurable.
 *
 * ENFORCE_LIMITS stays false until in-app purchases are live and approved: enforcing a
 * limit users cannot lift would lock them out. Usage is still measured and shown.
 * Existing records and export are never locked, on any plan.
 */
export const ENFORCE_LIMITS = false;
export const PURCHASES_AVAILABLE = false;

export interface PlanLimits {
  activeCustomers: number | null;
  issuedDocumentsPerMonth: number | null;
}

export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    price: null,
    limits: { activeCustomers: 10, issuedDocumentsPerMonth: 10 } as PlanLimits,
    features: ['Voice and typed capture, offline', '10 active customers', '10 issued quotes or invoices a month', 'Unlimited drafts, tasks and notes', 'Your logo on branded PDFs', 'Backup & export, always'],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    // Planned list prices (D-036). Store/Paddle prices replace these at purchase time.
    price: { monthly: '$9.99', annual: '$79.99', annualPerMonth: '$6.67' },
    limits: { activeCustomers: null, issuedDocumentsPerMonth: null } as PlanLimits,
    features: ['Unlimited customers and issued documents', 'Payment links and QR codes on invoices', 'Deposits and recurring invoice drafts', 'Chase list with ready reminders', 'Expenses, profit by customer and CSV reports', 'Opero AI: 300 captures a month'],
  },
} as const;

/** Side-by-side comparison shown on the Plans screen and operopro.app/pricing. */
export const PLAN_COMPARISON: { label: string; free: string | boolean; pro: string | boolean }[] = [
  { label: 'Capture by voice or text, offline', free: true, pro: true },
  { label: 'Active customers', free: '10', pro: 'Unlimited' },
  { label: 'Issued quotes and invoices', free: '10 a month', pro: 'Unlimited' },
  { label: 'Drafts, tasks, reminders, notes', free: 'Unlimited', pro: 'Unlimited' },
  { label: 'Branded PDFs with your logo', free: true, pro: true },
  { label: 'Payment link and QR on invoices', free: false, pro: true },
  { label: 'Deposits and recurring drafts', free: false, pro: true },
  { label: 'Expenses, profit and CSV reports', free: false, pro: true },
  { label: 'Opero AI captures (optional)', free: '20 a month', pro: '300 a month' },
  { label: 'Backup and export', free: 'Always', pro: 'Always' },
];

export type PlanId = keyof typeof PLANS;

export interface Usage {
  activeCustomers: number;
  issuedThisMonth: number;
  /** Usage period (calendar month in the business time zone), e.g. "2026-12". */
  period: string;
  /** First day of the next period — when the monthly allowance resets. */
  resetsOn: LocalDate;
}

/**
 * Local usage meter. Trade-off (documented in docs/DECISIONS.md): a device-only workspace can
 * be reset by reinstalling without a backup or by changing the device clock. Server-side
 * reconciliation is required before any paid metered cloud feature.
 */
export async function getUsage(db: Db, workspaceId: string, timezone: string, now = new Date()): Promise<Usage> {
  const period = periodKey(now, timezone);
  const p = zonedParts(now, timezone);
  const next = p.month === 12 ? `${p.year + 1}-01-01` : `${p.year}-${String(p.month + 1).padStart(2, '0')}-01`;
  const [activeCustomers, issuedThisMonth] = await Promise.all([
    countActiveCustomers(db, workspaceId),
    countIssuedInPeriod(db, workspaceId, period),
  ]);
  return { activeCustomers, issuedThisMonth, period, resetsOn: next };
}

export type LimitCheck = { allowed: true } | { allowed: false; reason: string };

export function checkLimit(plan: PlanId, usage: Usage, action: 'add_customer' | 'issue_document', enforce = ENFORCE_LIMITS): LimitCheck {
  const limits = PLANS[plan].limits;
  if (!enforce) return { allowed: true };
  if (action === 'add_customer' && limits.activeCustomers !== null && usage.activeCustomers >= limits.activeCustomers) {
    return { allowed: false, reason: `The Free plan includes ${limits.activeCustomers} active customers. Archive a customer or upgrade to Pro.` };
  }
  if (action === 'issue_document' && limits.issuedDocumentsPerMonth !== null && usage.issuedThisMonth >= limits.issuedDocumentsPerMonth) {
    return { allowed: false, reason: `The Free plan includes ${limits.issuedDocumentsPerMonth} issued documents a month. Drafts are unlimited.` };
  }
  return { allowed: true };
}
