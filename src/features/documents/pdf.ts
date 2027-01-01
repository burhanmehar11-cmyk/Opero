import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { stampPageNumbers } from './pdf-pages';
import { renderDocumentHtml, type PdfContext } from './pdf-html';
import { listAttachments, typeLabel, type DocumentRow } from './repo';
import type { Db } from '@/db/types';
import { getSignature } from '@/features/signatures/repo';
import type { AppSettings } from '@/features/settings/repo';

/** The document's signature and the workspace template defaults, ready for rendering. */
export async function pdfExtras(db: Db, doc: Pick<DocumentRow, 'id' | 'workspace_id' | 'signature_id'>, settings: Pick<AppSettings, 'documentTemplate' | 'documentAccent' | 'amountDecimals'>): Promise<Pick<PdfContext, 'signature' | 'defaults' | 'attachments' | 'amountDecimals'>> {
  const sig = await getSignature(db, doc.workspace_id, doc.signature_id);
  const files = await listAttachments(db, doc.id);
  const attachments = (await Promise.all(files.map((f) => fileDataUri(f.uri)))).filter((u): u is string => !!u);
  return {
    attachments,
    amountDecimals: settings.amountDecimals,
    defaults: { templateId: settings.documentTemplate, accent: settings.documentAccent },
    signature: sig ? { strokes: sig.strokes, imageDataUri: sig.kind === 'image' ? await fileDataUri(sig.image_uri) : null } : null,
  };
}

export async function fileDataUri(uri: string | null | undefined): Promise<string | null> {
  if (!uri) return null;
  try {
    const file = new File(uri);
    if (!file.exists) return null;
    const b64 = await file.base64();
    const ext = uri.split('.').pop()?.toLowerCase();
    return `data:image/${ext === 'png' ? 'png' : ext === 'webp' ? 'webp' : 'jpeg'};base64,${b64}`;
  } catch {
    return null;
  }
}

/** Renders the document to a PDF file in the cache directory. Works offline. */
export async function createPdf(ctx: Omit<PdfContext, 'logoDataUri'>): Promise<string> {
  const html = renderDocumentHtml({ ...ctx, logoDataUri: await fileDataUri(ctx.business.logo_uri) });
  const size = ctx.paper === 'Letter' ? { width: 612, height: 792 } : { width: 595, height: 842 };
  const { uri, base64 } = await Print.printToFileAsync({ html, ...size, base64: true });
  // Add "Page X of Y" footers; fall back to the unnumbered file if stamping fails.
  try {
    if (base64) {
      const ref = `${typeLabel(ctx.doc.type)} ${ctx.doc.number ?? 'Draft'}`;
      new File(uri).write(await stampPageNumbers(base64, ref));
    }
  } catch {
    // keep the original PDF
  }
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
  try {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `${typeLabel(ctx.doc.type)} ${ctx.doc.number ?? ''}`.trim() });
  } finally {
    // The temporary file is removed once the share sheet closes; re-sharing regenerates it
    // from the same issued snapshot. Sharing never marks a document as sent.
    try {
      new File(uri).delete();
    } catch {
      // already gone
    }
  }
}

/** HTML for the in-app paper preview (same renderer as the PDF). */
export async function previewHtml(ctx: Omit<PdfContext, 'logoDataUri' | 'screen'>): Promise<string> {
  return renderDocumentHtml({ ...ctx, screen: true, logoDataUri: await fileDataUri(ctx.business.logo_uri) });
}

/** Opens the native print preview (also a PDF preview on iOS/Android). */
export async function previewPdf(ctx: Omit<PdfContext, 'logoDataUri'>): Promise<void> {
  const uri = await createPdf(ctx);
  await Print.printAsync({ uri });
}
