import { formatLocalDate } from '@/lib/dates';
import { allWholeUnits, calculateTotals, depositAmount, formatMoney, formatQuantity, formatRateBp, lineAmount } from '@/lib/money';
import { qrSvg } from '@/lib/qr';
import { parseStrokes, strokesToSvg } from '@/features/signatures/art';
import { DOCUMENT_INK, DOCUMENT_SECONDS, tint } from '@/theme/document-colors';

import type { BusinessSnapshot, CustomerSnapshot, DocumentDetail } from './repo';
import { formatMeasure, lineMeasure, measureIsTrivial } from './measure';
import { pdfLabels } from './pdf-labels';
import { lineGroups } from './sections';
import { parseSpecs } from './specs';
import { calcLine, deriveState, parseSnapshot } from './repo';
import { FILLED_HEADERS, resolveLook, type DocTemplate } from './templates';

export const escapeHtml = (s: string | null | undefined): string =>
  (s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const nl2br = (s: string | null | undefined) => escapeHtml(s).replace(/\n/g, '<br/>');

const BULLET = /^\s*[-•*]\s+(.*)$/;
const LABELLED = /^([^:\n]{1,32}):\s+(\S.*)$/;
/** "Warranty: 12 months" → bold label. URLs and times ("10:30") are left alone. */
function labelled(line: string): string {
  const m = LABELLED.exec(line);
  if (!m || /https?|www\./i.test(m[1]!) || /^\d+$/.test(m[1]!.trim())) return escapeHtml(line);
  return `<b>${escapeHtml(m[1])}:</b> ${escapeHtml(m[2])}`;
}
/**
 * Terms and payment details as typed, with two small niceties: lines starting with "-", "•"
 * or "*" become a bullet list, and a short "Label:" at the start of a line is bold.
 */
export function richText(s: string | null | undefined): string {
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) out.push(`<ul class="terms">${list.map((l) => `<li>${l}</li>`).join('')}</ul>`);
    list = [];
  };
  for (const line of (s ?? '').split('\n')) {
    const b = BULLET.exec(line);
    if (b) list.push(labelled(b[1]!));
    else {
      flush();
      out.push(`${labelled(line)}<br/>`);
    }
  }
  flush();
  return out.join('').replace(/(<br\/>)+$/, '');
}

/** Currencies usually written without decimals on quotes (Rs 588,897), unless set otherwise. */
const WHOLE_BY_DEFAULT = new Set(['PKR', 'INR', 'LKR', 'NPR', 'BDT']);
export function prefersWholeAmounts(pref: 'auto' | 'always' | null | undefined, currency: string): boolean {
  return pref === 'auto' || (pref == null && WHOLE_BY_DEFAULT.has(currency));
}

/** Your signature as stored: drawn strokes (JSON) or an image as a data URI. */
export interface SignatureArtwork {
  strokes?: string | null;
  imageDataUri?: string | null;
}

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
  /** Workspace defaults for drafts without their own template. */
  defaults?: { templateId?: string | null; accent?: string | null };
  /** Overrides the document's look (template gallery previews). */
  look?: { templateId: string; accent?: string | null };
  signature?: SignatureArtwork | null;
  /** Photo attachments as data URIs, printed after the totals. */
  attachments?: string[];
  /** 'auto' drops ".00" when every amount is whole; 'always' keeps decimals; null = by currency. */
  amountDecimals?: 'auto' | 'always' | null;
}

export interface CustomField {
  label: string;
  value: string;
}

export function parseCustomFields(json: string | null | undefined): CustomField[] {
  if (!json) return [];
  try {
    const v: unknown = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return v
      .filter((f): f is CustomField => !!f && typeof f.label === 'string' && typeof f.value === 'string')
      .map((f) => ({ label: f.label.trim().slice(0, 40), value: f.value.trim().slice(0, 200) }))
      .filter((f) => f.label && f.value)
      .slice(0, 10);
  } catch {
    return [];
  }
}

const SAFE_IMAGE = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;

function signatureMarkup(sig: SignatureArtwork | null | undefined): string | null {
  if (!sig) return null;
  const strokes = parseStrokes(sig.strokes);
  if (strokes) return strokesToSvg(strokes, DOCUMENT_INK.text, 54);
  if (sig.imageDataUri && SAFE_IMAGE.test(sig.imageDataUri)) return `<img class="sig-img" src="${sig.imageDataUri}" alt=""/>`;
  return null;
}

/** Decorative shapes behind or beside the header. Pure SVG, no user data. */
function decor(t: DocTemplate, accent: string): string {
  const second = t.second ? DOCUMENT_SECONDS[t.second] : tint(accent, 0.45);
  const svg = (body: string, cls = 'decor') => `<svg class="${cls}" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
  switch (t.header) {
    case 'diagonal':
      return svg(`<polygon points="380,0 600,0 600,160 300,160" fill="${second}" opacity="0.9"/><polygon points="455,0 600,0 600,160 395,160" fill="#FFFFFF" opacity="0.14"/>`);
    case 'wave':
      return svg(`<path d="M0,120 C120,90 220,150 340,118 C450,90 520,104 600,92 L600,160 L0,160 Z" fill="${second}" opacity="0.55"/><path d="M0,138 C140,112 250,160 380,136 C480,118 540,128 600,120 L600,160 L0,160 Z" fill="#FFFFFF" opacity="0.18"/>`);
    case 'blocks':
      return svg(`<rect x="470" y="-20" width="90" height="90" fill="${second}" opacity="0.5" transform="rotate(18 515 25)"/><rect x="530" y="70" width="70" height="70" fill="#FFFFFF" opacity="0.14" transform="rotate(-12 565 105)"/><rect x="410" y="96" width="44" height="44" fill="${second}" opacity="0.35"/>`);
    case 'corners':
      return svg(`<polygon points="470,0 600,0 600,130" fill="${accent}"/><polygon points="530,0 600,0 600,70" fill="${second}"/><polygon points="0,160 0,120 40,160" fill="${second}" opacity="0.7"/>`, 'decor decor-light');
    case 'circles':
      return svg(`<circle cx="560" cy="10" r="90" fill="${tint(accent, 0.8)}"/><circle cx="490" cy="-10" r="46" fill="${second}" opacity="0.55"/><circle cx="600" cy="120" r="34" fill="${accent}" opacity="0.25"/>`, 'decor decor-light');
    default:
      return '';
  }
}

function templateCss(t: DocTemplate, accent: string): string {
  const filled = FILLED_HEADERS.has(t.header);
  const soft = tint(accent, 0.94);
  const tinted = tint(accent, 0.86);
  const titleFont =
    t.font === 'serif'
      ? `font-family: Georgia, 'Times New Roman', serif; font-weight: 600; font-size: 25pt; letter-spacing: -0.3px;`
      : t.font === 'caps'
        ? 'font-weight: 800; font-size: 21pt; letter-spacing: 4px; text-transform: uppercase;'
        : 'font-weight: 800; font-size: 23pt; letter-spacing: 0.5px; text-transform: uppercase;';
  const head: Record<DocTemplate['table'], string> = {
    line: `th { border-bottom: 1.5px solid ${DOCUMENT_INK.text}; color: ${DOCUMENT_INK.muted}; }`,
    fill: `th { background: ${accent}; color: #FFFFFF; } th:first-child { border-radius: 6px 0 0 6px; } th:last-child { border-radius: 0 6px 6px 0; }`,
    dark: `th { background: ${DOCUMENT_INK.text}; color: #FFFFFF; }`,
    tint: `th { background: ${tinted}; color: ${accent}; } th:first-child { border-radius: 6px 0 0 6px; } th:last-child { border-radius: 0 6px 6px 0; }`,
  };
  const rows: Record<DocTemplate['rows'], string> = {
    lines: '',
    zebra: `tbody tr:nth-child(even) td { background: ${soft}; }`,
    grid: `td { border: 1px solid ${DOCUMENT_INK.rule}; } th { border: 1px solid ${DOCUMENT_INK.rule}; }`,
  };
  const totals: Record<DocTemplate['totals'], string> = {
    plain: '',
    bar: `.totals .grand { background: ${accent}; color: #FFFFFF; border-top: 0; border-radius: 6px; padding: 9px 10px; } .totals .due { background: ${DOCUMENT_INK.text}; color: #FFFFFF; }`,
    box: `.totals { background: ${soft}; border-radius: 10px; padding: 8px 6px; } .totals .grand { border-top-color: ${accent}; color: ${accent}; }`,
  };
  const header: Partial<Record<DocTemplate['header'], string>> = {
    plain: `.hd h1 { color: ${accent}; }`,
    letterhead: `.hd-row { flex-direction: column; align-items: center; text-align: center; gap: 14px; } .hd .who { align-items: center; } .hd .ttl { text-align: center; width: 100%; border-top: 2px solid ${accent}; padding-top: 12px; } .hd h1 { color: ${accent}; }`,
    stripe: `.hd { border-top: 10px solid ${accent}; padding-top: 18px; } .hd h1 { color: ${accent}; }`,
    sidebar: `.hd { border-left: 10px solid ${accent}; padding: 6px 0 6px 18px; } .hd h1 { color: ${accent}; } .parties { border-left: 10px solid ${tinted}; padding-left: 18px; }`,
    ruled: `.hd { border-bottom: 4px double ${accent}; padding-bottom: 16px; } .hd h1 { color: ${accent}; }`,
    band: `.hd { background: ${accent}; }${t.second ? ` .hd { border-bottom: 5px solid ${DOCUMENT_SECONDS[t.second]}; }` : ''}`,
    split: `.hd { background: linear-gradient(90deg, #FFFFFF 0 52%, ${accent} 52% 100%); border: 1px solid ${DOCUMENT_INK.rule}; } .hd .who, .hd .who .brand { color: ${DOCUMENT_INK.text}; }`,
    diagonal: `.hd { background: ${accent}; }`,
    wave: `.hd { background: ${accent}; padding-bottom: 40px; }`,
    blocks: `.hd { background: ${accent}; }`,
    dots: `.hd { background-color: ${accent}; background-image: radial-gradient(rgba(255,255,255,0.22) 1.5px, transparent 1.6px); background-size: 14px 14px; }`,
    gradient: `.hd { background: linear-gradient(120deg, ${accent} 0%, ${tint(accent, 0.3)} 70%, ${t.second ? DOCUMENT_SECONDS[t.second] : tint(accent, 0.6)} 100%); }`,
    corners: `.hd h1 { color: ${accent}; } .hd { padding-right: 120px; }`,
    arrow: `.hd h1 { display: inline-block; background: ${accent}; color: #FFFFFF; padding: 8px 34px 8px 16px; clip-path: polygon(0 0, 88% 0, 100% 50%, 88% 100%, 0 100%); } .hd-row { flex-direction: row-reverse; } .hd .ttl { text-align: left; }`,
    circles: `.hd h1 { color: ${accent}; } .hd { padding-right: 110px; }`,
    ribbon: `.hd h1 { display: inline-block; background: ${accent}; color: #FFFFFF; padding: 8px 18px 8px 26px; margin-left: -26px; border-radius: 0 40px 40px 0; } .hd-row { flex-direction: row-reverse; } .hd .ttl { text-align: left; }`,
  };
  return `
  .hd h1 { ${titleFont} margin: 0; }
  ${filled ? `.hd { color: #FFFFFF; border-radius: 10px; padding: 22px 24px; } .hd .no, .hd .brand-sub { color: rgba(255,255,255,0.82); } .hd .logo-wrap { background: #FFFFFF; border-radius: 8px; padding: 6px 8px; }` : ''}
  ${header[t.header] ?? ''}
  ${head[t.table]}
  ${rows[t.rows]}
  ${totals[t.totals]}
  .label { color: ${t.header === 'plain' || t.header === 'stripe' ? DOCUMENT_INK.muted : accent}; }
  .accent-rule { background: ${accent}; }
  `;
}

/**
 * Self-contained HTML for expo-print. Table headers repeat on every page and rows never
 * split across pages, so long documents paginate cleanly. Totals come from the same
 * deterministic calculation used everywhere else. Private notes and line costs are never
 * part of this output.
 */
export function renderDocumentHtml(ctx: PdfContext): string {
  const { doc, business: liveBusiness, customer: liveCustomer, locale, today, logoDataUri, paper = 'A4', screen = false } = ctx;
  const business = parseSnapshot<BusinessSnapshot>(doc.business_snapshot) ?? liveBusiness;
  const customer = parseSnapshot<CustomerSnapshot>(doc.customer_snapshot) ?? liveCustomer;
  const { template, accent } = ctx.look
    ? resolveLook({ status: 'draft', template_id: ctx.look.templateId, accent_color: ctx.look.accent ?? null })
    : resolveLook(doc, ctx.defaults);
  const date = (d: string | null) => (d ? formatLocalDate(d, locale) : '—');
  const totals = calculateTotals({
    lines: doc.items.map(calcLine),
    discountType: doc.discount_type,
    discountValue: doc.discount_value,
    shippingMinor: doc.shipping_minor ?? 0,
  });
  const L = pdfLabels(doc.language);
  // Issued documents print their frozen totals; drafts print live totals.
  const t = doc.status === 'draft' ? totals : { subtotal: doc.subtotal_minor, discount: doc.discount_minor, tax: doc.tax_minor, shipping: doc.shipping_minor ?? 0, total: doc.total_minor };
  const state = deriveState(doc, today);
  const showTax = doc.items.some((i) => i.tax_rate_bp > 0);
  const title = doc.type === 'invoice' ? L.invoice : L.quote;
  const watermark = doc.status === 'draft' ? L.draft : doc.status === 'void' ? L.void : null;
  const deposit = doc.status === 'draft' ? depositAmount(t.total, doc.deposit_type, doc.deposit_value) : doc.deposit_minor;
  // Pay-online block: invoices still owing money, or quotes that ask for a deposit.
  const showPayLink = !!doc.payment_link && doc.status !== 'void' && (doc.type === 'invoice' ? state.balance > 0 || doc.status === 'draft' : deposit > 0);
  // PAID only from recorded payments that cover the whole total.
  const paidStamp = doc.type === 'invoice' && doc.show_paid_stamp !== 0 && state.displayStatus === 'paid' && state.paid > 0;
  const fields = parseCustomFields(doc.custom_fields);
  const signature = signatureMarkup(ctx.signature);
  const clientStrokes = parseStrokes(doc.client_signature);
  const filled = FILLED_HEADERS.has(template.header);
  const specs = parseSpecs(doc.specs);
  const simple = doc.table_style === 'simple';
  const cols = simple ? 2 : showTax ? 5 : 4;
  const amountOf = (k: number) => totals.lineAmounts[k] ?? lineAmount(doc.items[k]!.quantity_milli, doc.items[k]!.unit_price_minor);
  const groups = lineGroups(doc.items, doc.items.map((_, k) => amountOf(k)));
  const showSubtotals = doc.section_subtotals === 1 && groups.length > 1;
  // Whole rupees (or any currency) only when no printed amount has a fraction.
  const whole = prefersWholeAmounts(ctx.amountDecimals, doc.currency) && allWholeUnits([
    ...doc.items.map((i) => i.unit_price_minor), ...doc.items.map((_, k) => amountOf(k)), ...totals.lineDiscounts, ...groups.map((g) => g.subtotal),
    t.subtotal, t.discount, t.tax, t.shipping ?? 0, t.total, state.paid, state.balance, deposit, state.depositDue,
  ], doc.currency);
  const money = (m: number) => formatMoney(m, doc.currency, locale, 'symbol', { wholeUnits: whole });

  const lineRow = (k: number) => {
    const i = doc.items[k]!;
    const off = totals.lineDiscounts[k] ?? 0;
    const offLabel = off ? `<div class="off">${escapeHtml(L.discount)}${i.discount_type === 'percent' ? ` ${escapeHtml(formatRateBp(i.discount_value))}` : ''}: −${escapeHtml(money(off))}</div>` : '';
    const m = lineMeasure(i);
    const qty = `${formatQuantity(i.quantity_milli)}${i.unit ? ` ${i.unit}` : ''}`;
    // How the amount was worked out: the size always; in the simple table also qty × rate.
    const working = simple
      ? m || i.quantity_milli !== 1000 || i.unit
        ? `${m ? formatMeasure(m) : qty} × ${money(i.unit_price_minor)}${showTax && i.tax_rate_bp ? ` · ${L.tax} ${formatRateBp(i.tax_rate_bp)}` : ''}`
        : showTax && i.tax_rate_bp ? `${L.tax} ${formatRateBp(i.tax_rate_bp)}` : ''
      : m && !measureIsTrivial(m) ? formatMeasure(m) : '';
    return `<tr>
        <td class="desc">${nl2br(i.description)}${working ? `<div class="calc">${escapeHtml(working)}</div>` : ''}${offLabel}</td>
        ${simple ? '' : `<td class="num">${escapeHtml(formatQuantity(i.quantity_milli))}${i.unit ? ` <span class="unit">${escapeHtml(i.unit)}</span>` : ''}</td>
        <td class="num">${escapeHtml(money(i.unit_price_minor))}</td>
        ${showTax ? `<td class="num">${escapeHtml(formatRateBp(i.tax_rate_bp))}</td>` : ''}`}
        <td class="num strong">${escapeHtml(money(amountOf(k)))}</td>
      </tr>`;
  };
  const rows = groups
    .map((g) => `${g.title ? `<tr class="sec"><td colspan="${cols}">${escapeHtml(g.title)}</td></tr>` : ''}${g.indexes.map(lineRow).join('')}${showSubtotals
      ? `<tr class="secsum"><td colspan="${cols - 1}">${escapeHtml(g.title ? L.sectionSubtotal(g.title) : L.subtotal)}</td><td class="num">${escapeHtml(money(g.subtotal))}</td></tr>` : ''}`)
    .join('');
  const specsHtml = specs.length
    ? `<div class="specs">${specs.map((sec) => `<div class="spec-sec">${sec.title ? `<div class="spec-title">${escapeHtml(sec.title)}</div>` : ''}<div class="spec-grid">${sec.rows
      .map((r) => `<div class="spec-row"><div class="spec-k">${nl2br(r.label)}</div><div class="spec-v">${nl2br(r.value)}</div></div>`).join('')}</div></div>`).join('')}</div>`
    : '';
  const signLines = doc.sign_lines === 1;

  const party = (p: { name: string; company?: string | null; email: string | null; phone: string | null; address: string | null; tax_id?: string | null; tax_label?: string | null; website?: string | null; license_number?: string | null } | null) =>
    p
      ? `<div class="party-name">${escapeHtml(p.name)}</div>
         ${p.company ? `<div>${escapeHtml(p.company)}</div>` : ''}
         ${p.address ? `<div>${nl2br(p.address)}</div>` : ''}
         ${p.email ? `<div>${escapeHtml(p.email)}</div>` : ''}
         ${p.phone ? `<div>${escapeHtml(p.phone)}</div>` : ''}
         ${p.website ? `<div>${escapeHtml(p.website)}</div>` : ''}
         ${p.tax_id ? `<div>${escapeHtml(p.tax_label?.trim() || L.taxId)}: ${escapeHtml(p.tax_id)}</div>` : ''}
         ${p.license_number ? `<div>${escapeHtml(p.license_number)}</div>` : ''}`
      : `<div class="muted">${escapeHtml(L.noCustomer)}</div>`;
  const shipTo = customer?.shipping_address?.trim() && customer.shipping_address.trim() !== customer.address?.trim() ? customer.shipping_address : null;

  const details = [
    [`${title} ${L.number}`, doc.number ?? L.draft],
    [L.date, date(doc.issue_date)],
    ...(doc.due_date ? [[doc.type === 'invoice' ? L.dueDate : L.validUntil, date(doc.due_date)]] : []),
    ...(doc.po_number ? [[L.poNumber, doc.po_number]] : []),
    ...(doc.source_quote_number ? [[L.refQuote, doc.source_quote_number]] : []),
    ...fields.map((f) => [f.label, f.value]),
  ]
    .map(([k, v]) => `<div class="kv"><span>${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></div>`)
    .join('');

  const logo = logoDataUri ? `<div class="logo-wrap"><img class="logo" src="${escapeHtml(logoDataUri)}" alt=""/></div>` : '';

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="${screen ? 'width=640' : 'width=device-width, initial-scale=1'}"/>
<title>${escapeHtml(title)} ${escapeHtml(doc.number ?? L.draft)}</title>
<style>
  @page { size: ${paper === 'Letter' ? 'letter' : 'A4'}; margin: 16mm 14mm 18mm; }
  ${screen ? `html { background: ${DOCUMENT_INK.paper}; } body { padding: 28px 24px 40px; }` : ''}
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: ${DOCUMENT_INK.text}; font-size: ${doc.font_size === 's' ? '9.5pt' : doc.font_size === 'l' ? '12pt' : '10.5pt'}; line-height: 1.45; margin: 0; }
  .off { font-size: 0.85em; color: ${DOCUMENT_INK.muted}; margin-top: 2px; }
  .unit { color: ${DOCUMENT_INK.muted}; font-size: 0.9em; }
  .hd { position: relative; overflow: hidden; margin-bottom: 22px; }
  .hd-row { position: relative; z-index: 1; display: flex; justify-content: space-between; align-items: center; gap: 24px; }
  .decor { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; }
  .decor-light { left: auto; width: 60%; }
  .who { display: flex; flex-direction: column; gap: 6px; }
  .brand { font-size: 15pt; font-weight: 700; }
  .brand-sub { color: ${DOCUMENT_INK.muted}; font-size: 9.5pt; }
  .logo { max-height: 52px; max-width: 170px; display: block; }
  .logo-wrap { align-self: flex-start; }
  .ttl { text-align: right; }
  .no { margin-top: 4px; color: ${DOCUMENT_INK.muted}; font-weight: 600; }
  .project { font-weight: 600; font-size: 11.5pt; margin-bottom: 14px; }
  .parties { display: flex; gap: 24px; margin-bottom: 22px; }
  .party { flex: 1; min-width: 0; }
  .details { flex: 0 0 34%; }
  .kv { display: flex; justify-content: space-between; gap: 10px; padding: 1px 0; }
  .kv span { color: ${DOCUMENT_INK.muted}; }
  .kv b { font-weight: 600; text-align: right; }
  .label { text-transform: uppercase; font-size: 8pt; letter-spacing: 1px; margin-bottom: 4px; font-weight: 700; }
  .party-name { font-weight: 600; font-size: 11.5pt; }
  .muted { color: ${DOCUMENT_INK.muted}; }
  .note { margin: 0 0 18px; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; break-inside: avoid; }
  th { text-align: left; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.8px; padding: 8px 8px; font-weight: 700; }
  td { padding: 9px 8px; border-bottom: 1px solid ${DOCUMENT_INK.rule}; vertical-align: top; }
  th.num, td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  td.desc { word-break: break-word; }
  .strong { font-weight: 600; }
  .calc { font-size: 0.88em; color: ${DOCUMENT_INK.muted}; margin-top: 2px; font-variant-numeric: tabular-nums; }
  .specs { margin: 0 0 20px; }
  .spec-sec { margin-bottom: 14px; }
  .spec-title { color: ${accent}; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; font-size: 9pt; padding-bottom: 6px; margin-bottom: 8px; border-bottom: 1.5px solid ${DOCUMENT_INK.rule}; page-break-after: avoid; break-after: avoid; }
  .spec-grid { border: 1px solid ${DOCUMENT_INK.rule}; border-radius: 4px; overflow: hidden; }
  .spec-row { display: flex; border-top: 1px solid ${DOCUMENT_INK.rule}; page-break-inside: avoid; break-inside: avoid; }
  .spec-row:first-child { border-top: none; }
  .spec-k { flex: 0 0 40%; padding: 7px 10px; background: ${tint(accent, 0.94)}; font-weight: 600; color: ${DOCUMENT_INK.muted}; border-right: 1px solid ${DOCUMENT_INK.rule}; word-break: break-word; }
  .spec-v { flex: 1; padding: 7px 10px; font-weight: 600; word-break: break-word; }
  ul.terms { margin: 0 0 6px; padding-left: 18px; }
  ul.terms li { margin: 0 0 4px; }
  .sign .art.blank { height: 58px; }
  .sum { position: relative; display: flex; justify-content: flex-end; margin-top: 16px; page-break-inside: avoid; break-inside: avoid; }
  .totals { width: 46%; min-width: 240px; }
  .totals div { display: flex; justify-content: space-between; padding: 5px 8px; font-variant-numeric: tabular-nums; }
  .totals .grand { border-top: 1.5px solid ${DOCUMENT_INK.text}; margin-top: 4px; padding-top: 9px; font-size: 13pt; font-weight: 700; }
  .totals .due { background: ${DOCUMENT_INK.paidBg}; color: ${DOCUMENT_INK.paidText}; border-radius: 6px; font-weight: 700; margin-top: 4px; }
  .stamp { position: absolute; left: 6%; top: 18px; transform: rotate(-14deg); border: 3.5px solid ${DOCUMENT_INK.stamp}; color: ${DOCUMENT_INK.stamp}; border-radius: 10px; padding: 6px 20px; font-size: 26pt; font-weight: 900; letter-spacing: 6px; opacity: 0.85; }
  .stamp small { display: block; font-size: 8pt; letter-spacing: 1px; font-weight: 700; text-align: center; }
  .notes { margin-top: 26px; page-break-inside: avoid; break-inside: avoid; }
  .notes p { margin: 0 0 12px; }
  .signs { display: flex; justify-content: space-between; gap: 32px; margin-top: 30px; page-break-inside: avoid; break-inside: avoid; }
  .sign { min-width: 200px; }
  .sign.me { margin-left: auto; text-align: right; }
  .sign .art { height: 58px; display: flex; align-items: flex-end; }
  .sign.me .art { justify-content: flex-end; }
  .sign .line { border-top: 1px solid ${DOCUMENT_INK.text}; margin-top: 4px; padding-top: 4px; font-size: 9pt; color: ${DOCUMENT_INK.muted}; }
  .sig-img { max-height: 56px; max-width: 220px; }
  .attach { margin-top: 26px; }
  .attach-grid { display: flex; flex-wrap: wrap; gap: 10px; }
  .attach-grid img { width: calc(50% - 5px); max-height: 300px; object-fit: contain; border: 1px solid ${DOCUMENT_INK.rule}; border-radius: 8px; page-break-inside: avoid; break-inside: avoid; }
  .footer { margin-top: 30px; padding-top: 10px; border-top: 1px solid ${DOCUMENT_INK.rule}; color: ${DOCUMENT_INK.muted}; font-size: 8.5pt; text-align: center; }
  .accent-rule { height: 4px; border-radius: 2px; margin-top: 18px; }
  .deposit { color: ${DOCUMENT_INK.paidText}; font-weight: 600; }
  .pay { display: flex; gap: 16px; align-items: center; margin-top: 22px; padding: 12px 14px; border: 1px solid ${DOCUMENT_INK.rule}; border-radius: 8px; page-break-inside: avoid; break-inside: avoid; }
  .pay a { color: ${accent}; word-break: break-all; }
  .pay svg { flex-shrink: 0; }
  .watermark { position: fixed; top: 38%; left: 0; right: 0; text-align: center; font-size: 96pt; font-weight: 800; color: ${DOCUMENT_INK.draft}; transform: rotate(-24deg); z-index: -1; }
  ${templateCss(template, accent)}
  tbody tr.sec td { background: transparent !important; border: none !important; border-bottom: 1.5px solid ${tint(accent, 0.6)} !important; color: ${accent}; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; font-size: 8.5pt; padding-top: 14px; page-break-after: avoid; break-after: avoid; }
  tbody tr.secsum td { background: ${tint(accent, 0.94)} !important; font-weight: 600; }
</style></head>
<body class="tpl-${template.id}">
  ${watermark ? `<div class="watermark">${watermark}</div>` : ''}
  <header class="hd">
    ${decor(template, accent)}
    <div class="hd-row">
      <div class="who">${logo}<div class="brand">${escapeHtml(business.name)}</div>${business.owner_name && business.owner_name !== business.name ? `<div class="brand-sub">${escapeHtml(business.owner_name)}</div>` : ''}</div>
      <div class="ttl"><h1>${escapeHtml(title)}</h1>${filled || template.header === 'arrow' || template.header === 'ribbon' ? `<div class="no">${escapeHtml(doc.number ?? L.draft)}</div>` : ''}</div>
    </div>
  </header>
  ${doc.title ? `<div class="project">${escapeHtml(doc.title)}</div>` : ''}
  <div class="parties">
    <div class="party"><div class="label">${escapeHtml(L.from)}</div>${party(business)}</div>
    <div class="party"><div class="label">${escapeHtml(doc.type === 'invoice' ? L.billTo : L.preparedFor)}</div>${party(customer)}${shipTo ? `<div class="label" style="margin-top:8px">${escapeHtml(L.shipTo)}</div><div>${nl2br(shipTo)}</div>` : ''}</div>
    <div class="party details"><div class="label">${escapeHtml(L.details)}</div>${details}</div>
  </div>
  ${doc.head_note ? `<p class="note">${nl2br(doc.head_note)}</p>` : ''}
  ${specsHtml}
  <table>
    <thead><tr>
      <th>${escapeHtml(L.description)}</th>${simple ? '' : `<th class="num">${escapeHtml(L.qty)}</th><th class="num">${escapeHtml(L.unitPrice)}</th>${showTax ? `<th class="num">${escapeHtml(L.tax)}</th>` : ''}`}<th class="num">${escapeHtml(L.amount)}</th>
    </tr></thead>
    <tbody>${rows || `<tr><td colspan="${cols}" class="muted">${escapeHtml(L.noLines)}</td></tr>`}</tbody>
  </table>
  <div class="sum">
    ${paidStamp ? `<div class="stamp">${escapeHtml(L.paidStamp)}${state.paid ? `<small>${escapeHtml(money(state.paid))}</small>` : ''}</div>` : ''}
    <div class="totals">
      <div><span>${escapeHtml(L.subtotal)}</span><span>${escapeHtml(money(t.subtotal))}</span></div>
      ${t.discount ? `<div><span>${escapeHtml(L.discount)}${doc.discount_type === 'percent' ? ` (${escapeHtml(formatRateBp(doc.discount_value))})` : ''}</span><span>−${escapeHtml(money(t.discount))}</span></div>` : ''}
      ${showTax || t.tax ? `<div><span>${escapeHtml(L.tax)}</span><span>${escapeHtml(money(t.tax))}</span></div>` : ''}
      ${t.shipping ? `<div><span>${escapeHtml(L.shipping)}</span><span>${escapeHtml(money(t.shipping))}</span></div>` : ''}
      <div class="grand"><span>${escapeHtml(L.total)} ${escapeHtml(doc.currency)}</span><span>${escapeHtml(money(t.total))}</span></div>
      ${doc.type === 'invoice' && state.paid > 0 ? `<div><span>${escapeHtml(L.paid)}</span><span>−${escapeHtml(money(state.paid))}</span></div>
      <div class="due"><span>${escapeHtml(L.balanceDue)}</span><span>${escapeHtml(money(state.balance))}</span></div>` : ''}
      ${deposit > 0 && doc.type === 'quote' ? `<div class="deposit"><span>${escapeHtml(L.depositToConfirm)}${doc.deposit_type === 'percent' ? ` (${escapeHtml(formatRateBp(doc.deposit_value))})` : ''}</span><span>${escapeHtml(money(deposit))}</span></div>` : ''}
      ${deposit > 0 && doc.type === 'invoice' && (doc.status === 'draft' || state.depositDue > 0) ? `<div class="due"><span>${escapeHtml(L.depositDueNow)}</span><span>${escapeHtml(money(doc.status === 'draft' ? deposit : state.depositDue))}</span></div>` : ''}
    </div>
  </div>
  ${showPayLink ? `<div class="pay">${qrSvg(doc.payment_link!, 96)}<div><div class="label">${escapeHtml(L.payOnline)}</div><div>${escapeHtml(L.scanOrOpen)} <a href="${escapeHtml(doc.payment_link)}">${escapeHtml(doc.payment_link)}</a></div>${doc.number ? `<div class="muted">${escapeHtml(L.includeRef(doc.number))}</div>` : ''}</div></div>` : ''}
  ${(doc.payment_instructions && doc.type === 'invoice') || doc.notes ? `<div class="notes">
    ${doc.payment_instructions && doc.type === 'invoice' ? `<div class="label">${escapeHtml(L.paymentDetails)}</div><p>${richText(doc.payment_instructions)}</p>` : ''}
    ${doc.notes ? `<div class="label">${escapeHtml(L.termsNotes)}</div><p>${richText(doc.notes)}</p>` : ''}
  </div>` : ''}
  ${signLines ? `<div class="signs">
    <div class="sign"><div class="art${clientStrokes ? '' : ' blank'}">${clientStrokes ? strokesToSvg(clientStrokes, DOCUMENT_INK.text, 54) : ''}</div><div class="line"><b>${escapeHtml(L.clientAcceptance)}</b><br/>${escapeHtml(doc.client_signed_name || customer?.name || '')}${doc.client_signed_at ? ` · ${escapeHtml(date(doc.client_signed_at.slice(0, 10)))}` : ''}</div></div>
    <div class="sign me"><div class="art${signature ? '' : ' blank'}">${signature ?? ''}</div><div class="line"><b>${escapeHtml(L.preparedBy)}</b><br/>${escapeHtml(business.owner_name || business.name)}</div></div>
  </div>` : signature || clientStrokes ? `<div class="signs">
    ${clientStrokes ? `<div class="sign"><div class="art">${strokesToSvg(clientStrokes, DOCUMENT_INK.text, 54)}</div><div class="line">${escapeHtml(L.clientSignature)}${doc.client_signed_name ? ` · ${escapeHtml(doc.client_signed_name)}` : ''}${doc.client_signed_at ? ` · ${escapeHtml(date(doc.client_signed_at.slice(0, 10)))}` : ''}</div></div>` : ''}
    ${signature ? `<div class="sign me"><div class="art">${signature}</div><div class="line">${escapeHtml(business.owner_name || business.name)}</div></div>` : ''}
  </div>` : ''}
  ${(ctx.attachments ?? []).filter((a) => SAFE_IMAGE.test(a)).length ? `<div class="attach"><div class="label">${escapeHtml(L.attachments)}</div><div class="attach-grid">${(ctx.attachments ?? []).filter((a) => SAFE_IMAGE.test(a)).map((a) => `<img src="${a}" alt=""/>`).join('')}</div></div>` : ''}
  ${doc.foot_note ? `<p class="note" style="margin-top:22px">${nl2br(doc.foot_note)}</p>` : ''}
  ${business.footer ? `<div class="footer">${nl2br(business.footer)}</div>` : ''}
</body></html>`;
}
