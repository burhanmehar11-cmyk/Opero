import { shouldAskForRating } from './rate';

// Hoisted by Jest above the import.
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, Alert: { alert: jest.fn() }, Linking: { openURL: jest.fn() }, Share: { share: jest.fn() } }));
jest.mock('@/features/documents/repo', () => ({ listDocuments: jest.fn() }));
jest.mock('@/features/settings/repo', () => ({ getSettings: jest.fn(), setSetting: jest.fn() }));


describe('rating prompt', () => {
  const now = Date.parse('2026-12-23T10:00:00Z');
  it('waits for the third fully paid invoice', () => {
    expect(shouldAskForRating({ asked: 0, lastAskedAt: null }, 2, now)).toBe(false);
    expect(shouldAskForRating({ asked: 0, lastAskedAt: null }, 3, now)).toBe(true);
  });
  it('asks at most twice, 60 days apart', () => {
    expect(shouldAskForRating({ asked: 1, lastAskedAt: '2026-12-01T10:00:00Z' }, 9, now)).toBe(false);
    expect(shouldAskForRating({ asked: 1, lastAskedAt: '2026-09-01T10:00:00Z' }, 9, now)).toBe(true);
    expect(shouldAskForRating({ asked: 2, lastAskedAt: '2025-01-01T10:00:00Z' }, 9, now)).toBe(false);
  });
});
