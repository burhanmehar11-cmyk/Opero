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

/** Escape a user string for use inside a LIKE pattern with ESCAPE '\\'. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
