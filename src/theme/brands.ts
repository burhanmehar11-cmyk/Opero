/**
 * Brand colours of the apps Opero hands a document to. Used only behind their logos on the
 * Send screen (each app's own published colour), never for Opero's own UI.
 */
export const BRAND_COLORS = {
  whatsapp: '#25D366',
  whatsappBusiness: '#128C7E',
  gmail: '#EA4335',
  outlook: '#0F6CBD',
  messages: '#34C759',
  telegram: '#26A5E4',
  slack: '#4A154B',
  onBrand: '#FFFFFF',
  /** White tile behind marks that are coloured themselves (Gmail, Telegram, Slack), like their app icons. */
  lightTile: '#FFFFFF',
  lightTileBorder: '#DCE2EC',
} as const;
