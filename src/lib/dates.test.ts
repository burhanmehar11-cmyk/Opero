import {
  addDaysLocal,
  formatRelativeInstant,
  isValidLocalDate,
  todayLocal,
  weekdayOf,
  zonedInstant,
  zonedParts,
} from './dates';

describe('time zones', () => {
  it('converts wall-clock time to UTC across DST', () => {
    // New York: EDT (UTC-4) in July, EST (UTC-5) in December.
    expect(zonedInstant('America/New_York', 2026, 7, 3, 10, 0).toISOString()).toBe('2026-07-03T14:00:00.000Z');
    expect(zonedInstant('America/New_York', 2026, 12, 4, 10, 0).toISOString()).toBe('2026-12-04T15:00:00.000Z');
    // London on the day clocks go back (25 Oct 2026).
    expect(zonedInstant('Europe/London', 2026, 10, 25, 9, 0).toISOString()).toBe('2026-10-25T09:00:00.000Z');
  });

  it('computes "today" in the workspace zone, not UTC', () => {
    const instant = new Date('2026-12-01T03:00:00Z');
    expect(todayLocal('America/Los_Angeles', instant)).toBe('2026-11-30');
    expect(todayLocal('Asia/Tokyo', instant)).toBe('2026-12-01');
    expect(zonedParts(instant, 'Asia/Tokyo').hour).toBe(12);
  });
});

describe('local dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDaysLocal('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysLocal('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('validates', () => {
    expect(isValidLocalDate('2026-02-29')).toBe(false);
    expect(isValidLocalDate('2028-02-29')).toBe(true);
    expect(isValidLocalDate('2026-1-01')).toBe(false);
  });
  it('knows weekdays', () => {
    expect(weekdayOf('2026-12-04')).toBe(5); // Friday
  });
});

describe('formatRelativeInstant', () => {
  it('labels today and tomorrow', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    expect(formatRelativeInstant('2026-12-01T15:00:00Z', 'UTC', 'en-US', now)).toMatch(/^Today, 3:00/);
    expect(formatRelativeInstant('2026-12-02T09:00:00Z', 'UTC', 'en-US', now)).toMatch(/^Tomorrow, 9:00/);
  });
});
