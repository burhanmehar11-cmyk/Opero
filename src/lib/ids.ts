import * as Crypto from 'expo-crypto';

/** RFC 4122 v4 UUID. Client-generated so records can later sync without remapping. */
export function newId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (typeof g.crypto?.randomUUID === 'function') return g.crypto.randomUUID();
  return Crypto.randomUUID();
}
