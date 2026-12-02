import * as Localization from 'expo-localization';

import { deviceTimeZone } from './dates';
import { SUPPORTED_CURRENCIES } from './money';

export function deviceLocale(): string {
  try {
    return Localization.getLocales()[0]?.languageTag ?? 'en-US';
  } catch {
    return 'en-US';
  }
}

export function deviceCurrency(): string {
  try {
    const c = Localization.getLocales()[0]?.currencyCode;
    if (c && /^[A-Z]{3}$/.test(c)) return c;
  } catch {
    // fall through
  }
  return 'USD';
}

const COMMON_ZONES = [
  'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Phoenix', 'America/Chicago',
  'America/New_York', 'America/Toronto', 'America/Halifax', 'America/Mexico_City', 'America/Bogota', 'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires', 'Atlantic/Reykjavik', 'Europe/London', 'Europe/Dublin', 'Europe/Lisbon', 'Europe/Paris',
  'Europe/Berlin', 'Europe/Madrid', 'Europe/Rome', 'Europe/Amsterdam', 'Europe/Stockholm', 'Europe/Warsaw', 'Europe/Athens',
  'Europe/Istanbul', 'Africa/Lagos', 'Africa/Johannesburg', 'Africa/Nairobi', 'Africa/Cairo', 'Asia/Dubai', 'Asia/Riyadh',
  'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Shanghai',
  'Asia/Tokyo', 'Asia/Seoul', 'Australia/Perth', 'Australia/Adelaide', 'Australia/Sydney', 'Australia/Brisbane',
  'Pacific/Auckland', 'UTC',
];

export function timeZoneOptions(): string[] {
  let zones: string[] = COMMON_ZONES;
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
    const all = intl.supportedValuesOf?.('timeZone');
    if (all?.length) zones = all;
  } catch {
    // Hermes builds without the full ICU list fall back to common zones.
  }
  const device = deviceTimeZone();
  return [...new Set([device, ...zones])];
}

export function currencyOptions(current?: string): { value: string; label: string }[] {
  const names = (() => {
    try {
      return new Intl.DisplayNames(['en'], { type: 'currency' });
    } catch {
      return null;
    }
  })();
  const list = [...new Set([...(current ? [current] : []), deviceCurrency(), ...SUPPORTED_CURRENCIES])];
  void names;
  return list.map((c) => ({ value: c, label: currencyLabel(c) }));
}

/** "New York · Eastern Time" style label for a time zone. */
export function timeZoneLabel(tz: string): string {
  const city = tz.split('/').pop()?.replace(/_/g, ' ') ?? tz;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'long' }).formatToParts(new Date());
    const name = parts.find((p) => p.type === 'timeZoneName')?.value?.replace(/ (Standard|Daylight) Time$/, ' Time');
    return name && name !== tz ? `${city} · ${name}` : city;
  } catch {
    return city;
  }
}

/** "USD · US dollar". */
export function currencyLabel(code: string): string {
  try {
    const name = new Intl.DisplayNames(['en'], { type: 'currency' }).of(code);
    return name ? `${code} · ${name.charAt(0).toUpperCase()}${name.slice(1)}` : code;
  } catch {
    return code;
  }
}
