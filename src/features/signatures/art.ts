/**
 * Drawn signatures are stored as SVG path data in the pad's own coordinates, so they print
 * sharp at any size and never need an image file. Only plain path commands are accepted.
 */
export interface SignatureStrokes {
  w: number;
  h: number;
  paths: string[];
}

const PATH = /^[MLQCZmlqcz0-9.,\s-]+$/;
const MAX_PATHS = 400;
const MAX_PATH_LEN = 40_000;

export function isValidPath(d: string): boolean {
  return d.length > 0 && d.length <= MAX_PATH_LEN && PATH.test(d);
}

export function parseStrokes(json: string | null | undefined): SignatureStrokes | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as Partial<SignatureStrokes>;
    if (typeof v.w !== 'number' || typeof v.h !== 'number' || !(v.w > 0) || !(v.h > 0) || !Array.isArray(v.paths)) return null;
    const paths = v.paths.filter((p): p is string => typeof p === 'string' && isValidPath(p)).slice(0, MAX_PATHS);
    return paths.length ? { w: Math.round(v.w), h: Math.round(v.h), paths } : null;
  } catch {
    return null;
  }
}

export function serializeStrokes(s: SignatureStrokes): string {
  return JSON.stringify({ w: Math.round(s.w), h: Math.round(s.h), paths: s.paths.filter(isValidPath).slice(0, MAX_PATHS) });
}

/** Rounds to one decimal so stored paths stay small. */
const r = (n: number) => Math.round(n * 10) / 10;

/** Turns sampled points into a smooth path (quadratic curves through midpoints). */
export function pointsToPath(points: { x: number; y: number }[]): string {
  const first = points[0];
  if (!first) return '';
  if (points.length === 1) {
    const p = first;
    return `M${r(p.x)} ${r(p.y)} L${r(p.x + 0.1)} ${r(p.y + 0.1)}`;
  }
  let d = `M${r(first.x)} ${r(first.y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!;
    const n = points[i + 1]!;
    d += ` Q${r(p.x)} ${r(p.y)} ${r((p.x + n.x) / 2)} ${r((p.y + n.y) / 2)}`;
  }
  const last = points[points.length - 1]!;
  return `${d} L${r(last.x)} ${r(last.y)}`;
}

/** Standalone SVG for HTML/PDF output. */
export function strokesToSvg(s: SignatureStrokes, color: string, heightPx = 56): string {
  const width = Math.round((s.w / s.h) * heightPx);
  const stroke = Math.max(2, Math.round(s.h / 60));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.w} ${s.h}" width="${width}" height="${heightPx}" aria-hidden="true">${s.paths
    .map((d) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('')}</svg>`;
}
