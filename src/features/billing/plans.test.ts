import { canUseFeature, checkLimit, ENFORCE_LIMITS, limitsEnforced } from './plans';

describe('plan limits', () => {
  it('does not block anything while enforcement is off', () => {
    expect(checkLimit('free', { activeCustomers: 50, issuedThisMonth: 50, period: '2026-12', resetsOn: '2027-01-01' }, 'add_customer')).toEqual({ allowed: true });
  });
  it('enforces free limits when enabled', () => {
    expect(checkLimit('free', { activeCustomers: 10, issuedThisMonth: 0, period: '2026-12', resetsOn: '2027-01-01' }, 'add_customer', true).allowed).toBe(false);
    expect(checkLimit('free', { activeCustomers: 9, issuedThisMonth: 0, period: '2026-12', resetsOn: '2027-01-01' }, 'add_customer', true).allowed).toBe(true);
    expect(checkLimit('free', { activeCustomers: 0, issuedThisMonth: 10, period: '2026-12', resetsOn: '2027-01-01' }, 'issue_document', true).allowed).toBe(false);
    expect(checkLimit('free', { activeCustomers: 0, issuedThisMonth: 9, period: '2026-12', resetsOn: '2027-01-01' }, 'issue_document', true).allowed).toBe(true);
    expect(checkLimit('pro', { activeCustomers: 500, issuedThisMonth: 500, period: '2026-12', resetsOn: '2027-01-01' }, 'issue_document', true).allowed).toBe(true);
  });
});

describe('Pro feature locks', () => {
  it('everything is open while limits are off', () => {
    expect(canUseFeature('free', 'reports')).toBe(true);
  });
  it('Free is locked out of Pro features only when enforced', () => {
    expect(canUseFeature('free', 'chase', true)).toBe(false);
    expect(canUseFeature('pro', 'chase', true)).toBe(true);
  });
});

describe('where limits apply', () => {
  it('limits stay off in builds that cannot sell Pro (tests, iOS, Expo Go)', () => {
    expect(ENFORCE_LIMITS).toBe(true);
    expect(limitsEnforced()).toBe(false);
  });
});
