import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { renderDocumentHtml, type PdfContext } from './pdf-html';
import { typeLabel } from './repo';

async function logoDataUri(uri: string | null | undefined): Promise<string | null> {
  if (!uri) return null;
  try {
    const file = new File(uri);
    if (!file.exists) return null;
    const b64 = await file.base64();
    const ext = uri.split('.').pop()?.toLowerCase();
    return `data:image/${ext === 'png' ? 'png' : 'jpeg'};base64,${b64}`;
  } catch {
    return null;
  }
}

/** Renders the document to a PDF file in the cache directory. Works offline. */
export async function createPdf(ctx: Omit<PdfContext, 'logoDataUri'>): Promise<string> {
  const html = renderDocumentHtml({ ...ctx, logoDataUri: await logoDataUri(ctx.business.logo_uri) });
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  // Give the file a human-friendly name for the share sheet.
  const name = `${typeLabel(ctx.doc.type)}-${(ctx.doc.number ?? 'Draft').replace(/[^\w-]+/g, '_')}.pdf`;
  try {
    const target = new File(Paths.cache, name);
    if (target.exists) target.delete();
    new File(uri).move(target);
    return target.uri;
  } catch {
    return uri;
  }
}

export async function sharePdf(ctx: Omit<PdfContext, 'logoDataUri'>): Promise<void> {
  const uri = await createPdf(ctx);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `${typeLabel(ctx.doc.type)} ${ctx.doc.number ?? ''}`.trim() });
}

/** Opens the native print preview (also a PDF preview on iOS/Android). */
export async function previewPdf(ctx: Omit<PdfContext, 'logoDataUri'>): Promise<void> {
  const uri = await createPdf(ctx);
  await Print.printAsync({ uri });
}
