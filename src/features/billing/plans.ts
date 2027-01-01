import type { Db } from '@/db/types';
import { countActiveCustomers } from '@/features/customers/repo';
import { countIssuedInPeriod, periodKey } from '@/features/documents/repo';
import { zonedParts, type LocalDate } from '@/lib/dates';

import { purchasesSupported } from './store';

/**
 * Plan definitions. Prices and limits are hypotheses (docs/PRODUCT.md) and configurable.
 *
 * Free limits and Pro locks are on from v8 (founder, 24 Dec 2026, D-049) — but only in builds
 * that can sell Pro (Google Play Billing). Elsewhere (iOS, Expo Go, web, tests) a limit users
 * couldn't lift would lock them out, so everything stays open there.
 * Existing records and export are never locked, on any plan.
 */
export const ENFORCE_LIMITS = true;

/** True when Free limits and Pro locks apply in this build. */
export function limitsEnforced(): boolean {
  return ENFORCE_LIMITS && purchasesSupported();
}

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
    features: ['Unlimited customers and issued documents', 'All 24 templates in your brand colour', 'Signature photos and client signatures', 'Payment links and QR codes on invoices', 'Deposits and recurring invoice drafts', 'Chase list with ready reminders', 'Expenses, profit by customer and CSV reports', 'Opero AI: 300 captures a month'],
  },
} as const;

/** Side-by-side comparison shown on the Plans screen and operopro.app/pricing. */
export const PLAN_COMPARISON: { label: string; free: string | boolean; pro: string | boolean }[] = [
  { label: 'Capture by voice or text, offline', free: true, pro: true },
  { label: 'Active customers', free: '10', pro: 'Unlimited' },
  { label: 'Issued quotes and invoices', free: '10 a month', pro: 'Unlimited' },
  { label: 'Drafts, tasks, reminders, notes', free: 'Unlimited', pro: 'Unlimited' },
  { label: 'Branded PDFs with your logo', free: true, pro: true },
  { label: 'Sizes to sq ft / m², sections, specifications', free: true, pro: true },
  { label: 'Invoice templates', free: '6', pro: 'All 24 + your colours' },
  { label: 'Draw your signature, PAID stamp', free: true, pro: true },
  { label: 'Signature from a photo, client signature', free: false, pro: true },
  { label: 'Saved items and services', free: '20', pro: 'Unlimited' },
  { label: 'Photo attachments and custom fields', free: false, pro: true },
  { label: 'Document languages', free: 'English', pro: '8 languages' },
  { label: 'Payment link and QR on invoices', free: false, pro: true },
  { label: 'Deposits and recurring drafts', free: false, pro: true },
  { label: 'Expenses, profit and CSV reports', free: false, pro: true },
  { label: 'Opero AI captures (optional)', free: '20 a month', pro: '300 a month' },
  { label: 'Backup and export', free: 'Always', pro: 'Always' },
];

export type PlanId = keyof typeof PLANS;

/**
 * Pro-only features (D-036). Locked only when limitsEnforced() and the plan is Free.
 * Locks apply to starting something new — records you already have (issued documents with
 * a payment link or deposit, running repeat schedules, saved expenses) always stay usable.
 */
export type ProFeature = 'payment_link' | 'deposits' | 'recurring' | 'chase' | 'expenses' | 'reports' | 'templates' | 'signature_photo' | 'client_signature' | 'attachments' | 'custom_fields' | 'catalog' | 'languages';

export const PRO_FEATURES: Record<ProFeature, { title: string; message: string }> = {
  payment_link: { title: 'Payment links and QR codes', message: 'Print your Stripe, PayPal or bank payment link with a QR code on every invoice, so customers pay in one tap.' },
  deposits: { title: 'Deposits', message: 'Ask for a deposit on quotes and invoices, carried from quote to invoice and tracked until it’s paid.' },
  recurring: { title: 'Recurring invoices', message: 'Repeat an invoice weekly, monthly, quarterly or yearly — Opero prepares the draft on each date.' },
  chase: { title: 'Get paid list', message: 'See who owes you, which deposits are due and which quotes are waiting, with a ready reminder for each.' },
  expenses: { title: 'Expenses', message: 'Record costs with receipt photos and see profit by customer.' },
  reports: { title: 'Reports and CSV', message: 'Invoiced, received, expenses and profit for any period, with CSV export for your accountant.' },
  templates: { title: 'All 24 templates', message: 'Every template in every style, in your own brand colour. Free includes one template from each style.' },
  signature_photo: { title: 'Signature from a photo', message: 'Use a photo of your signature or company stamp, and keep several saved signatures.' },
  client_signature: { title: 'Client signature', message: 'Let your client sign the quote or invoice on your phone. Their signature prints on the PDF.' },
  attachments: { title: 'Photo attachments', message: 'Add photos of the work, receipts or plans to a quote or invoice. They print after the totals.' },
  languages: { title: 'Documents in other languages', message: 'Print invoice and quote labels in German, Spanish, French, Italian, Portuguese, Dutch or Indonesian.' },
  custom_fields: { title: 'Custom fields', message: 'Add your own fields such as PO number, vehicle or project code. They print with the document details.' },
  catalog: { title: 'Unlimited saved items', message: 'Free keeps up to 20 saved items and services. Pro keeps as many as you need.' },
};

/** Saved items and services on Free. */
export const FREE_CATALOG_LIMIT = 20;

export function canUseFeature(plan: PlanId, _feature: ProFeature, enforce = limitsEnforced()): boolean {
  return !enforce || plan === 'pro';
}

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

export function checkLimit(plan: PlanId, usage: Usage, action: 'add_customer' | 'issue_document', enforce = limitsEnforced()): LimitCheck {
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
