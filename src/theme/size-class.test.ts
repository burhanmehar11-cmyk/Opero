import { isPhoneSized, sizeClassFor } from './size-class';

describe('size classes', () => {
  it('uses the Android breakpoints', () => {
    expect(sizeClassFor(400)).toBe('compact');
    expect(sizeClassFor(599)).toBe('compact');
    expect(sizeClassFor(600)).toBe('medium');
    expect(sizeClassFor(700)).toBe('medium');
    expect(sizeClassFor(840)).toBe('expanded');
    expect(sizeClassFor(1000)).toBe('expanded');
  });
  it('treats a device as a phone by its smallest side', () => {
    expect(isPhoneSized(390, 844)).toBe(true);
    expect(isPhoneSized(844, 390)).toBe(true);
    expect(isPhoneSized(673, 841)).toBe(false); // unfolded foldable
    expect(isPhoneSized(1280, 800)).toBe(false); // tablet
  });
});
