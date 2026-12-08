import { getSettings, type WebLicense } from '@/features/settings/repo';
import { createTestDb } from '@/test/node-db';

import { GRACE_MS, licenseActive, normalizeCode, redeemCode, refreshLicense, removeLicense } from './web-license';

const TXN = 'txn_01abcdefghijklmnopqrstuvwx';
const NOW = Date.parse('2026-12-08T12:00:00Z');
const license = (over: Record<string, unknown> = {}) => ({
  active: true, status: 'active', period: 'annual', validUntil: '2027-12-08T12:00:00Z', endsAt: null, subscriptionId: 'sub_01abcdefghijklmnopqrstuvwx', ...over,
});
const reply = (status: number, body: unknown) => jest.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })) as unknown as typeof fetch;

describe('Opero Pro codes', () => {
  it('normalizes pasted codes and rejects anything else', () => {
    expect(normalizeCode(`  Code: ${TXN.toUpperCase()} `)).toBe(TXN);
    expect(normalizeCode('sub_01abcdefghijklmnopqrstuvwx')).toBe('sub_01abcdefghijklmnopqrstuvwx');
    expect(normalizeCode('txn_short')).toBeNull();
    expect(normalizeCode('hello')).toBeNull();
  });

  it('keeps Pro until the paid period ends plus a short grace, never after', () => {
    const l = { code: TXN, ...license({ validUntil: '2026-12-10T00:00:00Z' }), checkedAt: '2026-12-08T00:00:00Z' } as WebLicense;
    expect(licenseActive(l, Date.parse('2026-12-11T00:00:00Z'))).toBe(true);
    expect(licenseActive(l, Date.parse('2026-12-10T00:00:00Z') + GRACE_MS + 1)).toBe(false);
    expect(licenseActive({ ...l, active: false }, NOW)).toBe(false);
    expect(licenseActive(null, NOW)).toBe(false);
  });

  it('redeems an active code: stores it and turns Pro on', async () => {
    const db = await createTestDb();
    const f = reply(200, { license: license() });
    await redeemCode(db, TXN, f, NOW);
    const s = await getSettings(db);
    expect(s.plan).toBe('pro');
    expect(s.webLicense).toMatchObject({ code: TXN, period: 'annual', checkedAt: '2026-12-08T12:00:00.000Z' });
    expect(JSON.parse((f as jest.Mock).mock.calls[0][1].body)).toEqual({ code: TXN });
  });

  it('shows the server’s reason and stays Free for unknown or ended codes', async () => {
    const db = await createTestDb();
    await expect(redeemCode(db, TXN, reply(404, { error: { code: 'not_found', message: 'We couldn’t find that code.' } }), NOW)).rejects.toThrow('We couldn’t find that code.');
    await expect(redeemCode(db, TXN, reply(200, { license: license({ active: false, status: 'canceled' }) }), NOW)).rejects.toThrow(/ended/);
    await expect(redeemCode(db, 'nope', reply(200, {}), NOW)).rejects.toThrow(/doesn’t look like/);
    expect((await getSettings(db)).plan).toBe('free');
  });

  it('re-checks at most daily; offline keeps Pro, a cancelled subscription turns it off', async () => {
    const db = await createTestDb();
    await redeemCode(db, TXN, reply(200, { license: license() }), NOW);

    const unused = reply(200, { license: license() });
    await refreshLicense(db, unused, NOW + 60_000);
    expect(unused).not.toHaveBeenCalled();

    const offline = jest.fn(async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch;
    await refreshLicense(db, offline, NOW + 2 * 86_400_000);
    expect((await getSettings(db)).plan).toBe('pro');

    await refreshLicense(db, reply(200, { license: license({ active: false, status: 'canceled' }) }), NOW + 3 * 86_400_000);
    expect((await getSettings(db)).plan).toBe('free');
  });

  it('a code the server no longer recognises ends Pro; removing the code turns Pro off', async () => {
    const db = await createTestDb();
    await redeemCode(db, TXN, reply(200, { license: license() }), NOW);
    await refreshLicense(db, reply(422, { error: { code: 'not_pro', message: 'This code isn’t for Opero Pro.' } }), NOW, true);
    expect((await getSettings(db)).plan).toBe('free');

    await redeemCode(db, TXN, reply(200, { license: license() }), NOW);
    await removeLicense(db);
    const s = await getSettings(db);
    expect(s.plan).toBe('free');
    expect(s.webLicense).toBeNull();
  });
});
