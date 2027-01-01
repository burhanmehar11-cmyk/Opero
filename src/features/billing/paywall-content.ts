import type { IconName } from '@/components/icon';

/** Benefit slides on the Upgrade screen. Only features Opero Pro really includes. */
export const PRO_SLIDES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'color-palette-outline', title: 'All 24 templates', body: 'Every style — Simple to Creative — in your own brand colour.' },
  { icon: 'create-outline', title: 'Sign your way', body: 'Draw it, or use a photo of your signature or stamp. Let clients sign on your phone.' },
  { icon: 'qr-code-outline', title: 'Get paid in one tap', body: 'Your payment link and QR code printed on every invoice.' },
  { icon: 'people-outline', title: 'No limits', body: 'Unlimited customers, issued documents and saved items.' },
  { icon: 'trending-up-outline', title: 'Reports and profit', body: 'Invoiced, received, expenses and profit, with CSV for your accountant.' },
  { icon: 'repeat-outline', title: 'Deposits and repeats', body: 'Ask for a deposit and repeat invoices weekly, monthly or yearly.' },
];

export const PAYWALL_FAQ: { q: string; a: string }[] = [
  { q: 'Do I need an account?', a: 'No. Pro is tied to your Google Play account. Restore purchases on a new phone with the same Google account.' },
  { q: 'Is there a free trial?', a: 'New subscribers get 7 days free when Google Play offers the trial on your account — the plan then says “7 days free”. You are charged only when the trial ends, and cancelling in Google Play before then costs nothing.' },
  { q: 'Can I cancel any time?', a: 'Yes. Manage or cancel in Google Play → Payments & subscriptions. Pro stays on until the end of the period you paid for.' },
  { q: 'What happens to my documents if I cancel?', a: 'Nothing is deleted or locked. Everything you made stays, including issued documents with Pro templates. New Pro-only items need Pro again.' },
  { q: 'Does Pro work offline?', a: 'Yes. Opero works without internet. Google Play only needs a connection to buy or restore.' },
];
