import { accentHex, canUseLook, getTemplate, TEMPLATES, type DocTemplate } from './templates';

/** The "Recommended" tab and the first-run carousel: free looks first, then Pro highlights. */
export const RECOMMENDED_IDS = ['classic', 'pro-band', 'geo-diagonal', 'creative-wave', 'color-teal', 'simple-clean', 'pro-gold', 'geo-arrow', 'color-plum', 'creative-ribbon', 'pro-corporate', 'classic-letter'];
export const RECOMMENDED: DocTemplate[] = RECOMMENDED_IDS.map((id) => getTemplate(id));
/** First-run carousel: a short, varied set ending in "More templates". */
export const ONBOARDING_IDS = ['classic', 'pro-band', 'geo-diagonal', 'creative-wave', 'pro-gold', 'geo-arrow', 'color-plum'];

export function lookAccess(templateId: string, accent: string | null, pro: boolean) {
  const t = getTemplate(templateId);
  const hex = accent ?? accentHex(t.accent);
  return { template: t, locked: !canUseLook(t, hex, pro) };
}

export const ALL_TEMPLATES = TEMPLATES;
