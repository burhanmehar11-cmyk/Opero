import { checkLimit } from './plans';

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
