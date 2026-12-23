import { parseStrokes, pointsToPath, serializeStrokes, strokesToSvg } from './art';

describe('signature art', () => {
  it('round-trips strokes and drops unsafe path data', () => {
    const json = JSON.stringify({ w: 300, h: 120, paths: ['M1 2 L3 4', '"><script>', 'M0 0 Q1 1 2 2'] });
    const s = parseStrokes(json)!;
    expect(s.paths).toEqual(['M1 2 L3 4', 'M0 0 Q1 1 2 2']);
    expect(parseStrokes(serializeStrokes(s))).toEqual(s);
  });

  it('rejects broken or empty input', () => {
    expect(parseStrokes(null)).toBeNull();
    expect(parseStrokes('nope')).toBeNull();
    expect(parseStrokes(JSON.stringify({ w: 0, h: 10, paths: ['M1 1'] }))).toBeNull();
    expect(parseStrokes(JSON.stringify({ w: 10, h: 10, paths: [] }))).toBeNull();
  });

  it('smooths points into a path and draws an SVG', () => {
    expect(pointsToPath([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }])).toBe('M0 0 Q10 10 15 5 L20 0');
    expect(pointsToPath([{ x: 5, y: 5 }])).toBe('M5 5 L5.1 5.1');
    const svg = strokesToSvg({ w: 300, h: 100, paths: ['M0 0 L10 10'] }, '#111111', 50);
    expect(svg).toContain('width="150" height="50"');
    expect(svg).toContain('d="M0 0 L10 10"');
  });
});
