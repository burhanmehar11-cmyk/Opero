import { documentImageScript } from './image-script';

describe('documentImageScript', () => {
  it('draws at the given width and scale and reports back to the app', () => {
    const s = documentImageScript({ widthCss: 794, scale: 2 });
    expect(s).toContain('var W = 794, S = 2');
    expect(s).toContain('foreignObject');
    expect(s).toContain('ReactNativeWebView.postMessage');
    expect(s.trim().endsWith('true;')).toBe(true);
  });
});
