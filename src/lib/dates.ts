import { TZDate } from '@date-fns/tz';

/**
 * Time conventions
 *  - Instants (due_at, reminder_at, created_at…) are stored as UTC ISO-8601 strings.
 *  - Calendar dates on documents (issue/due/valid-until, payment date) are stored as
 *    local 'YYYY-MM-DD' strings: an invoice due "5 Dec" is due on 5 Dec wherever you are.
 *  - "Today", overdue checks and natural-language parsing use the workspace time zone.
 */

export type LocalDate = string; // YYYY-MM-DD

export const nowIso = (): string => new Date().toISOString();

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const pad = (n: number, w = 2) => n.toString().padStart(w, '0');

/** Wall-clock parts of an instant in a time zone. */
export function zonedParts(instant: Date, tz: string) {
  const z = new TZDate(instant.getTime(), tz);
  return {
    year: z.getFullYear(),
    month: z.getMonth() + 1,
    day: z.getDate(),
    hour: z.getHours(),
    minute: z.getMinutes(),
    weekday: z.getDay(), // 0 = Sunday
  };
}

/** The UTC instant for a wall-clock time in a time zone (DST-aware). */
export function zonedInstant(tz: string, year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const z = new TZDate(year, month - 1, day, hour, minute, 0, tz);
  return new Date(z.getTime());
}

export function toLocalDate(instant: Date, tz: string): LocalDate {
  const p = zonedParts(instant, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function todayLocal(tz: string, now: Date = new Date()): LocalDate {
  return toLocalDate(now, tz);
}

export function parseLocalDate(d: LocalDate): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`Invalid local date: ${d}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function isValidLocalDate(d: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return false;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return dt.getUTCFullYear() === Number(m[1]) && dt.getUTCMonth() === Number(m[2]) - 1 && dt.getUTCDate() === Number(m[3]);
}

/** Calendar arithmetic on local dates (no time zone involved). */
export function addDaysLocal(d: LocalDate, days: number): LocalDate {
  const { year, month, day } = parseLocalDate(d);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Adds calendar months, clamping to the last day of shorter months (31 Jan + 1 → 28/29 Feb). */
export function addMonthsLocal(d: LocalDate, months: number): LocalDate {
  const { year, month, day } = parseLocalDate(d);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

/** Whole days from a to b (b − a); negative when b is earlier. */
export function daysBetweenLocal(a: LocalDate, b: LocalDate): number {
  const pa = parseLocalDate(a);
  const pb = parseLocalDate(b);
  return Math.round((Date.UTC(pb.year, pb.month - 1, pb.day) - Date.UTC(pa.year, pa.month - 1, pa.day)) / 86_400_000);
}

export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Day of week (0 = Sunday) of a local date. */
export function weekdayOf(d: LocalDate): number {
  const { year, month, day } = parseLocalDate(d);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Local date of a stored UTC instant, in a zone. */
export function instantToLocalDate(iso: string, tz: string): LocalDate {
  return toLocalDate(new Date(iso), tz);
}

/** A local date as a JS Date at local noon in `tz` (safe for pickers across DST). */
export function localDateToPickerDate(d: LocalDate, tz: string): Date {
  const { year, month, day } = parseLocalDate(d);
  return zonedInstant(tz, year, month, day, 12, 0);
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export function formatLocalDate(d: LocalDate, locale = 'en-US', opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  const { year, month, day } = parseLocalDate(d);
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatInstant(iso: string, tz: string, locale = 'en-US', opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }): string {
  try {
    return new Intl.DateTimeFormat(locale, { ...opts, timeZone: tz }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

/** "Today 10:00", "Tomorrow 09:00", "Fri 5 Dec, 10:00", "3 Jan 2027". */
export function formatRelativeInstant(iso: string, tz: string, locale = 'en-US', now: Date = new Date()): string {
  const target = instantToLocalDate(iso, tz);
  const today = todayLocal(tz, now);
  const time = formatInstant(iso, tz, locale, { hour: 'numeric', minute: '2-digit' });
  if (target === today) return `Today, ${time}`;
  if (target === addDaysLocal(today, 1)) return `Tomorrow, ${time}`;
  if (target === addDaysLocal(today, -1)) return `Yesterday, ${time}`;
  const sameYear = target.slice(0, 4) === today.slice(0, 4);
  return formatInstant(iso, tz, locale, sameYear
    ? { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function greetingFor(tz: string, now: Date = new Date()): string {
  const h = zonedParts(now, tz).hour;
  if (h < 5) return 'Good evening';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
