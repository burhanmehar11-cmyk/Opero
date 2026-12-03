import qrcode from 'qrcode-generator';

import { scanColors } from '@/theme/palette';

/**
 * QR codes for payment links, drawn as vector paths so they print sharply in PDFs and
 * render with react-native-svg in the app. Pure JS — no native module or network.
 */
export interface QrMatrix {
  size: number;
  /** One SVG path (unit squares) covering every dark module, offset by a 4-module quiet zone. */
  path: string;
  /** Size including the quiet zone. */
  viewBox: number;
}

const QUIET = 4;

// Encode text as UTF-8 bytes (links may contain non-ASCII characters).
qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'] ?? qrcode.stringToBytes;

export function qrMatrix(text: string): QrMatrix {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) path += `M${c + QUIET} ${r + QUIET}h1v1h-1z`;
    }
  }
  return { size: n, path, viewBox: n + QUIET * 2 };
}

/** Standalone SVG markup (for the PDF). */
export function qrSvg(text: string, px = 112): string {
  const m = qrMatrix(text);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${m.viewBox} ${m.viewBox}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="100%" height="100%" fill="${scanColors.light}"/><path d="${m.path}" fill="${scanColors.dark}"/></svg>`;
}
