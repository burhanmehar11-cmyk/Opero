import { z } from 'zod';

import { AppError } from './errors';

/** Parse with Zod, converting the first issue into a user-facing AppError('validation'). */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input);
  if (!r.success) {
    const first = r.error.issues[0];
    throw new AppError('validation', first?.message ?? 'Invalid input', { field: first?.path.join('.') });
  }
  return r.data;
}

/** Trimmed optional text: empty string → null. */
export const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v.length ? v : null))
    .nullable()
    .optional();

export const optionalEmail = z
  .string()
  .trim()
  .max(254)
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address')
  .transform((v) => (v.length ? v : null))
  .nullable()
  .optional();

/** Optional https link (payment pages): empty → null. Only https is accepted. */
export const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || isHttpsUrl(v), 'Enter a full link starting with https://')
  .transform((v) => (v.length ? v : null))
  .nullable()
  .optional();

export function isHttpsUrl(v: string): boolean {
  if (!/^https:\/\/[^\s/$.?#][^\s]*$/i.test(v)) return false;
  const host = v.slice(8).split(/[/?#]/)[0] ?? '';
  return /^[a-z0-9.-]+(:\d+)?$/i.test(host) && host.includes('.');
}

/** Escape a user string for use inside a LIKE pattern with ESCAPE '\\'. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
