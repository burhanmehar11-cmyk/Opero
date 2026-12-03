import { parseMoneyInput } from '@/lib/money';

/** Currencies written with "$" that a workspace may mean. */
const DOLLAR_CURRENCIES = new Set(['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'MXN']);

/** Currencies spoken of as "rupees". */
const RUPEE_CURRENCIES = new Set(['PKR', 'INR', 'LKR', 'NPR', 'MUR', 'SCR']);

const SYMBOLS: Record<string, string> = { '£': 'GBP', '€': 'EUR', '¥': 'JPY', '₹': 'INR', '₦': 'NGN', 'R$': 'BRL' };
const WORDS: Record<string, string> = {
  pound: 'GBP', pounds: 'GBP', quid: 'GBP', euro: 'EUR', euros: 'EUR', yen: 'JPY', rupees: 'INR', rupee: 'INR',
  dirhams: 'AED', dirham: 'AED',
};
const CODES = /\b(usd|gbp|eur|cad|aud|nzd|chf|sek|nok|dkk|pln|czk|jpy|sgd|hkd|inr|pkr|aed|sar|zar|ngn|kes|brl|mxn)\b/i;

export interface AmountMatch {
  minor: number;
  currency: string;
  /** Set when the currency had to be assumed — surfaced in the preview. */
  assumption: string | null;
  start: number;
  end: number;
}

const NUM = '(\\d{1,3}(?:[,\\s]\\d{3})+(?:\\.\\d{1,3})?|\\d+(?:[.,]\\d{1,3})?)(\\s?[kK])?';

function toMinor(numText: string, k: string | undefined, currency: string): number | null {
  const v = parseMoneyInput(numText.replace(/\s/g, ''), currency);
  if (v === null) return null;
  return k ? v * 1000 : v;
}

/**
 * Finds money amounts in free text. The workspace currency is used when no currency is
 * written; "$" maps to the workspace currency when it is a dollar currency, otherwise USD.
 */
export function findAmounts(text: string, workspaceCurrency: string): AmountMatch[] {
  const out: AmountMatch[] = [];
  const taken: [number, number][] = [];
  const overlaps = (s: number, e: number) => taken.some(([a, b]) => s < b && e > a);
  const push = (m: AmountMatch) => {
    if (overlaps(m.start, m.end)) return;
    taken.push([m.start, m.end]);
    out.push(m);
  };

  // Symbol before number: $500, £1,200.50, € 90, R$ 300
  const symRe = new RegExp(`(R\\$|US\\$|C\\$|A\\$|\\$|£|€|¥|₹|₦)\\s?${NUM}`, 'g');
  for (let m; (m = symRe.exec(text)); ) {
    const sym = m[1]!;
    let currency: string;
    let assumption: string | null = null;
    if (sym === 'US$') currency = 'USD';
    else if (sym === 'C$') currency = 'CAD';
    else if (sym === 'A$') currency = 'AUD';
    else if (sym === '$') {
      currency = DOLLAR_CURRENCIES.has(workspaceCurrency) ? workspaceCurrency : 'USD';
      if (currency !== 'USD' || workspaceCurrency !== 'USD') assumption = `"$" read as ${currency}`;
    } else currency = SYMBOLS[sym] ?? workspaceCurrency;
    const minor = toMinor(m[2]!, m[3], currency);
    if (minor !== null) push({ minor, currency, assumption, start: m.index, end: m.index + m[0].length });
  }

  // Number followed by a currency word or code: 500 dollars, 750 GBP, 20 quid
  const wordRe = new RegExp(`${NUM}\\s*(dollars?|bucks|pounds?|quid|euros?|yen|rupees?|dirhams?|usd|gbp|eur|cad|aud|nzd|chf|sek|nok|dkk|pln|czk|jpy|sgd|hkd|inr|pkr|aed|sar|zar|ngn|kes|brl|mxn)\\b`, 'gi');
  for (let m; (m = wordRe.exec(text)); ) {
    const word = m[3]!.toLowerCase();
    let currency: string;
    let assumption: string | null = null;
    if (word.startsWith('dollar') || word === 'bucks') {
      currency = DOLLAR_CURRENCIES.has(workspaceCurrency) ? workspaceCurrency : 'USD';
      if (workspaceCurrency !== currency || currency !== 'USD') assumption = `"dollars" read as ${currency}`;
    } else if (word.startsWith('rupee')) {
      currency = RUPEE_CURRENCIES.has(workspaceCurrency) ? workspaceCurrency : 'INR';
      if (currency !== workspaceCurrency) assumption = `"rupees" read as ${currency}`;
    } else currency = WORDS[word] ?? word.toUpperCase();
    const minor = toMinor(m[1]!, m[2], currency);
    if (minor !== null) push({ minor, currency, assumption, start: m.index, end: m.index + m[0].length });
  }

  // Code before number: USD 500
  const codeRe = new RegExp(`${CODES.source}\\s?${NUM}`, 'gi');
  for (let m; (m = codeRe.exec(text)); ) {
    const currency = m[1]!.toUpperCase();
    const minor = toMinor(m[2]!, m[3], currency);
    if (minor !== null) push({ minor, currency, assumption: null, start: m.index, end: m.index + m[0].length });
  }

  return out.sort((a, b) => a.start - b.start);
}

/** A bare number used as a price ("quote John 500 for logo"), in the workspace currency. */
export function findBareAmount(text: string, workspaceCurrency: string): AmountMatch | null {
  const re = new RegExp(`(?:^|\\s)${NUM}(?=\\s|,|$)(?!\\s*(?:hours?|hrs?|days?|items?|units?|x\\b|am|pm|%|st|nd|rd|th))`, 'g');
  for (let m; (m = re.exec(text)); ) {
    const minor = toMinor(m[1]!, m[2], workspaceCurrency);
    if (minor !== null && minor > 0) {
      const start = m.index + (m[0].length - m[0].trimStart().length);
      return { minor, currency: workspaceCurrency, assumption: `No currency given — using ${workspaceCurrency}`, start, end: m.index + m[0].length };
    }
  }
  return null;
}
