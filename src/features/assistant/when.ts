import { addDaysLocal, parseLocalDate, todayLocal, weekdayOf, WEEKDAYS, zonedInstant, zonedParts, type LocalDate } from '@/lib/dates';

/**
 * Deterministic date/time extraction for capture text, evaluated in the workspace time zone.
 *
 * Rules (shown to users as an explicit date in the preview, which they can change):
 *  - "Friday"            → the next Friday after today (today excluded).
 *  - "this Friday"       → Friday of the current week if still ahead, else next Friday.
 *  - "next Friday"       → Friday of next week (Mon–Sun weeks); same as "Friday" when that
 *                          Friday already falls in next week.
 *  - Date without a time → 09:00.  Time without a date → today if still ahead, else tomorrow.
 *  - "at 10" without am/pm → 7–11 am, 12 noon, 1–6 pm (business hours).
 */

export interface WhenResult {
  instant: Date;
  date: LocalDate;
  hasTime: boolean;
  /** Input with the matched phrase removed. */
  rest: string;
  matched: string;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthIndex = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const WD_RE = '(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)';
const wdIndex = (s: string) => WEEKDAYS.findIndex((w) => w.startsWith(s.slice(0, 3).toLowerCase()));

interface Span {
  start: number;
  end: number;
}

function removeSpans(text: string, spans: Span[]): string {
  let out = text;
  for (const s of [...spans].sort((a, b) => b.start - a.start)) out = out.slice(0, s.start) + ' ' + out.slice(s.end);
  return out
    .replace(/\s+([,.;])/g, '$1')
    .replace(/\b(on|at|by|for|in|due)\s*([,.;]|$)/gi, '$2')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '')
    .trim();
}

export function parseTime(text: string): { hour: number; minute: number; span: Span } | null {
  const named = /\b(noon|midday|midnight|end of (?:the )?day|eod|this morning|this afternoon|this evening|tonight|in the morning|in the afternoon|in the evening)\b/i.exec(text);
  const explicit = /\b(?:at|@|by)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/i.exec(text);
  const atOnly = /\b(?:at|@|by)\s+(\d{1,2})(?:[:.](\d{2}))?\b(?!\s*(?:%|hours?|hrs?|days?|items?|units?|[$£€]|dollars|pounds|euros))/i.exec(text);
  const clock = /\b(\d{1,2})[:](\d{2})\b/.exec(text);
  if (explicit) {
    let h = Number(explicit[1]);
    const m = Number(explicit[2] ?? 0);
    const pm = /p/i.test(explicit[3]!);
    if (h < 1 || h > 12 || m > 59) return null;
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
    return { hour: h, minute: m, span: { start: explicit.index, end: explicit.index + explicit[0].length } };
  }
  if (atOnly || clock) {
    const m0 = (atOnly ?? clock)!;
    let h = Number(m0[1]);
    const m = Number(m0[2] ?? 0);
    if (h > 23 || m > 59) return null;
    if (h >= 1 && h <= 6) h += 12; // "at 3" → 3 pm
    return { hour: h, minute: m, span: { start: m0.index, end: m0.index + m0[0].length } };
  }
  if (named) {
    const k = named[1]!.toLowerCase();
    const map: Record<string, [number, number]> = {
      noon: [12, 0], midday: [12, 0], midnight: [23, 59], eod: [17, 0], 'this morning': [9, 0], 'in the morning': [9, 0],
      'this afternoon': [15, 0], 'in the afternoon': [15, 0], 'this evening': [19, 0], 'in the evening': [19, 0], tonight: [20, 0],
    };
    const [hour, minute] = map[k] ?? (k.startsWith('end of') ? [17, 0] : [9, 0]);
    return { hour, minute, span: { start: named.index, end: named.index + named[0].length } };
  }
  return null;
}

function parseDate(text: string, today: LocalDate): { date: LocalDate; span: Span; impliesTime?: [number, number] } | null {
  const tests: [RegExp, (m: RegExpExecArray) => LocalDate | null][] = [
    [/\b(?:on\s+)?(\d{4})-(\d{2})-(\d{2})\b/, (m) => `${m[1]}-${m[2]}-${m[3]}`],
    [/\bday after tomorrow\b/i, () => addDaysLocal(today, 2)],
    [/\b(?:by\s+)?tomorrow\b/i, () => addDaysLocal(today, 1)],
    [/\b(?:by\s+)?(today|tonight|this (?:morning|afternoon|evening)|end of (?:the )?day|eod)\b/i, () => today],
    [/\bin\s+(\d{1,3}|a|an|one|two|three|four|five|six|seven)\s+(day|week)s?\b/i, (m) => {
      const n = ({ a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 } as Record<string, number>)[m[1]!.toLowerCase()] ?? Number(m[1]);
      return addDaysLocal(today, m[2]!.toLowerCase().startsWith('week') ? n * 7 : n);
    }],
    [/\bnext week\b/i, () => {
      const wd = weekdayOf(today);
      return addDaysLocal(today, ((8 - wd) % 7) || 7); // next Monday
    }],
    [new RegExp(`\\b(?:on\\s+)?(this|next|coming)?\\s*${WD_RE}\\b`, 'i'), (m) => {
      const target = wdIndex(m[2]!);
      if (target < 0) return null;
      const wd = weekdayOf(today);
      let ahead = (target - wd + 7) % 7 || 7; // strictly after today
      const mod = m[1]?.toLowerCase();
      if (mod === 'next') {
        const daysToSunday = (7 - wd) % 7; // current week ends Sunday
        if (ahead <= daysToSunday) ahead += 7;
      }
      return addDaysLocal(today, ahead);
    }],
    [new RegExp(`\\b(?:on\\s+)?${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'i'), (m) => buildDate(today, monthIndex(m[1]!), Number(m[2]), m[3])],
    [new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\.?(?:,?\\s+(\\d{4}))?\\b`, 'i'), (m) => buildDate(today, monthIndex(m[2]!), Number(m[1]), m[3])],
    [/\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b/i, (m) => {
      const { year, month, day } = parseLocalDate(today);
      const d = Number(m[1]);
      if (d < 1 || d > 31) return null;
      const target = d > day ? { y: year, mo: month } : month === 12 ? { y: year + 1, mo: 1 } : { y: year, mo: month + 1 };
      return valid(`${target.y}-${String(target.mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }],
  ];
  for (const [re, fn] of tests) {
    const m = re.exec(text);
    if (!m) continue;
    const date = fn(m);
    if (date) {
      const named = /tonight|this evening/i.test(m[0]) ? ([20, 0] as [number, number]) : /this afternoon/i.test(m[0]) ? ([15, 0] as [number, number]) : /end of|eod/i.test(m[0]) ? ([17, 0] as [number, number]) : undefined;
      return { date, span: { start: m.index, end: m.index + m[0].length }, impliesTime: named };
    }
  }
  return null;
}

function valid(d: string): LocalDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return null;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return dt.getUTCMonth() === Number(m[2]) - 1 ? d : null;
}

function buildDate(today: LocalDate, monthIdx: number, day: number, yearStr?: string): LocalDate | null {
  if (monthIdx < 0 || day < 1 || day > 31) return null;
  const { year } = parseLocalDate(today);
  let y = yearStr ? Number(yearStr) : year;
  let d = valid(`${y}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  if (d && !yearStr && d < today) {
    y += 1;
    d = valid(`${y}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }
  return d;
}

/** Relative instants: "in 2 hours", "in 30 minutes". */
function parseRelative(text: string, now: Date): { instant: Date; span: Span } | null {
  const m = /\bin\s+(\d{1,3}|an|a|one|two|half an)\s+(minute|min|hour|hr)s?\b/i.exec(text);
  if (!m) return null;
  const raw = m[1]!.toLowerCase();
  const n = raw === 'half an' ? 0.5 : ({ a: 1, an: 1, one: 1, two: 2 } as Record<string, number>)[raw] ?? Number(raw);
  const minutes = m[2]!.toLowerCase().startsWith('h') ? n * 60 : n;
  return { instant: new Date(now.getTime() + minutes * 60_000), span: { start: m.index, end: m.index + m[0].length } };
}

export function parseWhen(text: string, tz: string, now: Date = new Date()): WhenResult | null {
  const today = todayLocal(tz, now);
  const rel = parseRelative(text, now);
  if (rel) {
    return { instant: rel.instant, date: todayLocal(tz, rel.instant), hasTime: true, rest: removeSpans(text, [rel.span]), matched: text.slice(rel.span.start, rel.span.end) };
  }
  const date = parseDate(text, today);
  // Look for a time outside the date span to avoid reading "Dec 5" as 5 o'clock.
  const masked = date ? text.slice(0, date.span.start) + ' '.repeat(date.span.end - date.span.start) + text.slice(date.span.end) : text;
  const time = parseTime(masked);
  if (!date && !time) return null;
  const spans = [date?.span, time?.span].filter((s): s is Span => !!s);
  let localDate = date?.date ?? today;
  let [hour, minute] = time ? [time.hour, time.minute] : date?.impliesTime ?? [9, 0];
  if (!date && time) {
    // Time only: today if still ahead, otherwise tomorrow.
    const candidate = zonedInstant(tz, ...ymd(today), hour, minute);
    if (candidate.getTime() <= now.getTime()) localDate = addDaysLocal(today, 1);
  }
  const instant = zonedInstant(tz, ...ymd(localDate), hour, minute);
  const matched = spans.map((s) => text.slice(s.start, s.end).trim()).join(' ');
  return { instant, date: localDate, hasTime: !!time || !!date?.impliesTime, rest: removeSpans(text, spans), matched };
}

const ymd = (d: LocalDate): [number, number, number] => {
  const { year, month, day } = parseLocalDate(d);
  return [year, month, day];
};
