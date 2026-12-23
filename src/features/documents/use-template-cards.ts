import { useEffect, useMemo, useState } from 'react';

import { useToday } from '@/hooks/use-today';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { getDefaultSignature } from '@/features/signatures/repo';

import { fileDataUri } from './pdf';
import { renderDocumentHtml, type SignatureArtwork } from './pdf-html';
import { businessSnapshot } from './repo';
import { sampleDocument, SAMPLE_CUSTOMER } from './sample-document';
import type { GalleryCard } from './template-gallery';
import type { DocTemplate } from './templates';

/**
 * Preview cards for templates, drawn on an example invoice with the user's own business
 * name, logo, currency and default signature. The customer and lines are examples.
 */
export function useTemplateCards(templates: DocTemplate[], accent: string | null): GalleryCard[] | null {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const [assets, setAssets] = useState<{ logo: string | null; signature: SignatureArtwork | null } | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [logo, sig] = await Promise.all([fileDataUri(ws.logo_uri), getDefaultSignature(db, ws.id)]);
      const signature = sig ? { strokes: sig.strokes, imageDataUri: sig.kind === 'image' ? await fileDataUri(sig.image_uri) : null } : null;
      if (live) setAssets({ logo, signature });
    })().catch(() => live && setAssets({ logo: null, signature: null }));
    return () => {
      live = false;
    };
  }, [db, ws.id, ws.logo_uri]);

  return useMemo(() => {
    if (!assets) return null;
    const doc = sampleDocument({ currency: ws.currency, today });
    const business = businessSnapshot(ws);
    return templates.map((t) => ({
      id: t.id,
      name: t.name,
      pro: t.pro,
      html: renderDocumentHtml({ doc, business, customer: SAMPLE_CUSTOMER, locale: ws.locale, today, screen: true, logoDataUri: assets.logo, signature: assets.signature, look: { templateId: t.id, accent } }),
    }));
  }, [assets, templates, accent, ws, today]);
}
