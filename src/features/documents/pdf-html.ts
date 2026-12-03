import { formatLocalDate } from '@/lib/dates';
import { calculateTotals, depositAmount, formatMoney, formatQuantity, formatRateBp, lineAmount } from '@/lib/money';

import type { BusinessSnapshot, CustomerSnapshot, DocumentDetail } from './repo';
import { deriveState, parseSnapshot, typeLabel } from './repo';
import { qrSvg } from '@/lib/qr';
import { brandColors } from '@/theme/palette';

export const escapeHtml = (s: string | null | undefined): string =>
  (s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const nl2br = (s: string | null | undefined) => escapeHtml(s).replace(/\n/g, '<br/>');

export interface PdfContext {
  doc: DocumentDetail;
  /** Live business/customer details — used only for drafts (issued docs use snapshots). */
  business: BusinessSnapshot;
  customer: CustomerSnapshot | null;
  locale: string;
  today: string;
  logoDataUri?: string | null;
  /** 'A4' (default) or US 'Letter'. */
  paper?: 'A4' | 'Letter';
  /** In-app paper preview (adds page padding; print output is unchanged). */
  screen?: boolean;
}

/**
 * Self-contained HTML for expo-print. Table headers repeat on every page and rows never
 * split across pages, so long documents paginate cleanly. Totals come from the same
 * deterministic calculation used everywhere else.
 */
export function renderDocumentHtml({ doc, business: liveBusiness, customer: liveCustomer, locale, today, logoDataUri, paper = 'A4', screen = false }: PdfContext): string {
  const business = parseSnapshot<BusinessSnapshot>(doc.business_snapshot) ?? liveBusiness;
  const customer = parseSnapshot<CustomerSnapshot>(doc.customer_snapshot) ?? liveCustomer;
  const money = (m: number) => formatMoney(m, doc.currency, locale);
  const date = (d: string | null) => (d ? formatLocalDate(d, locale) : '—');
  const totals = calculateTotals({
    lines: doc.items.map((i) => ({ quantityMilli: i.quantity_milli, unitPriceMinor: i.unit_price_minor, taxRateBp: i.tax_rate_bp })),
    discountType: doc.discount_type,
    discountValue: doc.discount_value,
  });
  // Issued documents print their frozen totals; drafts print live totals.
  const t = doc.status === 'draft' ? totals : { subtotal: doc.subtotal_minor, discount: doc.discount_minor, tax: doc.tax_minor, total: doc.total_minor };
  const state = deriveState(doc, today);
  const showTax = doc.items.some((i) => i.tax_rate_bp > 0);
  const title = typeLabel(doc.type);
  const watermark = doc.status === 'draft' ? 'DRAFT' : doc.status === 'void' ? 'VOID' : null;
  const deposit = doc.status === 'draft' ? depositAmount(t.total, doc.deposit_type, doc.deposit_value) : doc.deposit_minor;
  // Pay-online block: invoices still owing money, or quotes that ask for a deposit.
  const showPayLink = !!doc.payment_link && doc.status !== 'void' && (doc.type === 'invoice' ? state.balance > 0 || doc.status === 'draft' : deposit > 0);

  const rows = doc.items
    .map(
      (i) => `<tr>
        <td class="desc">${nl2br(i.description)}</td>
        <td class="num">${escapeHtml(formatQuantity(i.quantity_milli))}</td>
        <td class="num">${escapeHtml(money(i.unit_price_minor))}</td>
        ${showTax ? `<td class="num">${escapeHtml(formatRateBp(i.tax_rate_bp))}</td>` : ''}
        <td class="num strong">${escapeHtml(money(lineAmount(i.quantity_milli, i.unit_price_minor)))}</td>
      </tr>`,
    )
    .join('');

  const party = (p: { name: string; company?: string | null; email: string | null; phone: string | null; address: string | null; tax_id?: string | null } | null) =>
    p
      ? `<div class="party-name">${escapeHtml(p.name)}</div>
         ${p.company ? `<div>${escapeHtml(p.company)}</div>` : ''}
         ${p.address ? `<div>${nl2br(p.address)}</div>` : ''}
         ${p.email ? `<div>${escapeHtml(p.email)}</div>` : ''}
         ${p.phone ? `<div>${escapeHtml(p.phone)}</div>` : ''}
         ${p.tax_id ? `<div>Tax ID: ${escapeHtml(p.tax_id)}</div>` : ''}`
      : '<div class="muted">No customer selected</div>';

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="${screen ? 'width=640' : 'width=device-width, initial-scale=1'}"/>
<title>${escapeHtml(title)} ${escapeHtml(doc.number ?? 'Draft')}</title>
<style>
  @page { size: ${paper === 'Letter' ? 'letter' : 'A4'}; margin: 18mm 16mm 20mm; }
  ${screen ? 'html { background: #ffffff; } body { padding: 28px 24px 40px; }' : ''}
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #14201C; font-size: 10.5pt; line-height: 1.45; margin: 0; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; margin-bottom: 28px; }
  .brand { font-size: 16pt; font-weight: 700; }
  .logo { max-height: 56px; max-width: 180px; margin-bottom: 8px; }
  .doc-title { text-align: right; }
  .doc-title h1 { font-family: Georgia, 'Times New Roman', serif; font-weight: 600; font-size: 24pt; margin: 0; color: ${brandColors.spruce}; letter-spacing: -0.3px; }
  .meta { margin-top: 6px; color: #5A6762; }
  .meta b { color: #14201C; font-weight: 600; }
  .parties { display: flex; gap: 32px; margin-bottom: 24px; }
  .party { flex: 1; }
  .label { text-transform: uppercase; font-size: 8pt; letter-spacing: 1px; color: #5A6762; margin-bottom: 4px; font-weight: 600; }
  .party-name { font-weight: 600; font-size: 11.5pt; }
  .muted { color: #5A6762; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; break-inside: avoid; }
  th { text-align: left; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.8px; color: #5A6762; border-bottom: 1.5px solid #14201C; padding: 8px 6px; }
  td { padding: 9px 6px; border-bottom: 1px solid #E3DFD5; vertical-align: top; }
  th.num, td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  td.desc { word-break: break-word; }
  .strong { font-weight: 600; }
  .totals { margin-top: 16px; margin-left: auto; width: 46%; min-width: 240px; page-break-inside: avoid; break-inside: avoid; }
  .totals div { display: flex; justify-content: space-between; padding: 5px 6px; font-variant-numeric: tabular-nums; }
  .totals .grand { border-top: 1.5px solid #14201C; margin-top: 4px; padding-top: 9px; font-size: 13pt; font-weight: 700; }
  .totals .due { background: #E1EEE9; color: #164A3D; border-radius: 6px; font-weight: 700; }
  .notes { margin-top: 28px; page-break-inside: avoid; break-inside: avoid; }
  .notes p { margin: 0 0 12px; white-space: normal; }
  .footer { margin-top: 32px; padding-top: 10px; border-top: 1px solid #E3DFD5; color: #5A6762; font-size: 8.5pt; text-align: center; }
  .deposit { color: #164A3D; font-weight: 600; }
  .pay { display: flex; gap: 16px; align-items: center; margin-top: 24px; padding: 12px 14px; border: 1px solid #E3DFD5; border-radius: 8px; page-break-inside: avoid; break-inside: avoid; }
  .pay a { color: ${brandColors.spruce}; word-break: break-all; }
  .pay svg { flex-shrink: 0; }
  .watermark { position: fixed; top: 38%; left: 0; right: 0; text-align: center; font-size: 96pt; font-weight: 800; color: rgba(176, 67, 43, 0.08); transform: rotate(-24deg); z-index: -1; }
</style></head>
<body>
  ${watermark ? `<div class="watermark">${watermark}</div>` : ''}
  <div class="top">
    <div>
      ${logoDataUri ? `<img class="logo" src="${escapeHtml(logoDataUri)}" alt=""/>` : ''}
      <div class="brand">${escapeHtml(business.name)}</div>
    </div>
    <div class="doc-title">
      <h1>${escapeHtml(title)}</h1>
      <div class="meta"><b>${escapeHtml(doc.number ?? 'Draft')}</b></div>
      <div class="meta">Issued <b>${escapeHtml(date(doc.issue_date))}</b></div>
      ${doc.due_date ? `<div class="meta">${doc.type === 'invoice' ? 'Due' : 'Valid until'} <b>${escapeHtml(date(doc.due_date))}</b></div>` : ''}
      ${doc.source_quote_number ? `<div class="meta">Ref. quote <b>${escapeHtml(doc.source_quote_number)}</b></div>` : ''}
    </div>
  </div>
  ${doc.title ? `<div class="party-name" style="margin-bottom:16px">${escapeHtml(doc.title)}</div>` : ''}
  <div class="parties">
    <div class="party"><div class="label">From</div>${party({ ...business, name: business.owner_name ? `${business.name}` : business.name })}</div>
    <div class="party"><div class="label">${doc.type === 'invoice' ? 'Bill to' : 'Prepared for'}</div>${party(customer)}</div>
  </div>
  <table>
    <thead><tr>
      <th>Description</th><th class="num">Qty</th><th class="num">Unit price</th>${showTax ? '<th class="num">Tax</th>' : ''}<th class="num">Amount</th>
    </tr></thead>
    <tbody>${rows || `<tr><td colspan="${showTax ? 5 : 4}" class="muted">No line items</td></tr>`}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${escapeHtml(money(t.subtotal))}</span></div>
    ${t.discount ? `<div><span>Discount${doc.discount_type === 'percent' ? ` (${escapeHtml(formatRateBp(doc.discount_value))})` : ''}</span><span>−${escapeHtml(money(t.discount))}</span></div>` : ''}
    ${showTax || t.tax ? `<div><span>Tax</span><span>${escapeHtml(money(t.tax))}</span></div>` : ''}
    <div class="grand"><span>Total ${escapeHtml(doc.currency)}</span><span>${escapeHtml(money(t.total))}</span></div>
    ${doc.type === 'invoice' && state.paid > 0 ? `<div><span>Paid</span><span>−${escapeHtml(money(state.paid))}</span></div>
    <div class="due"><span>Balance due</span><span>${escapeHtml(money(state.balance))}</span></div>` : ''}
    ${deposit > 0 && doc.type === 'quote' ? `<div class="deposit"><span>Deposit to confirm${doc.deposit_type === 'percent' ? ` (${escapeHtml(formatRateBp(doc.deposit_value))})` : ''}</span><span>${escapeHtml(money(deposit))}</span></div>` : ''}
    ${deposit > 0 && doc.type === 'invoice' && (doc.status === 'draft' || state.depositDue > 0) ? `<div class="due"><span>Deposit due now</span><span>${escapeHtml(money(doc.status === 'draft' ? deposit : state.depositDue))}</span></div>` : ''}
  </div>
  ${showPayLink ? `<div class="pay">${qrSvg(doc.payment_link!, 96)}<div><div class="label">Pay online</div><div>Scan the code or open <a href="${escapeHtml(doc.payment_link)}">${escapeHtml(doc.payment_link)}</a></div>${doc.number ? `<div class="muted">Please include ${escapeHtml(doc.number)} as the reference.</div>` : ''}</div></div>` : ''}
  ${doc.payment_instructions || doc.notes ? `<div class="notes">
    ${doc.payment_instructions && doc.type === 'invoice' ? `<div class="label">Payment details</div><p>${nl2br(doc.payment_instructions)}</p>` : ''}
    ${doc.notes ? `<div class="label">Notes</div><p>${nl2br(doc.notes)}</p>` : ''}
  </div>` : ''}
  ${business.footer ? `<div class="footer">${nl2br(business.footer)}</div>` : ''}
</body></html>`;
}
