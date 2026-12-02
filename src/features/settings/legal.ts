/**
 * In-app copies of the policy drafts in docs/legal/. They are drafts for founder/legal
 * review and are labelled as such in the UI.
 */
export const PRIVACY_POLICY: [string, string][] = [
  ['What you enter', 'Your business profile, customers, notes, tasks, quotes, invoices, payments and settings are stored in Opero’s database on your device. We cannot access them.'],
  ['Voice', 'When you record, your device’s speech recognition converts speech to text — on-device where supported, otherwise by Apple or Google under their terms. Opero does not store recordings. You can turn off keeping capture text.'],
  ['Reminders', 'Reminders are scheduled locally on your device.'],
  ['Files you share', 'PDFs, backups and email drafts go wherever you choose and may contain your customers’ details. Store them securely.'],
  ['Your customers', 'You control the personal data you record about your customers. Use Opero in line with the data-protection laws that apply to you.'],
  ['Retention and deletion', 'Data stays until you delete it. Data & backup → Delete all data, or uninstalling Opero, removes it from this device.'],
  ['Changes', 'If optional cloud features, AI services, analytics or subscriptions are added, this policy will be updated and consent requested where required before data leaves your device.'],
];

export const TERMS: [string, string][] = [
  ['The service', 'Opero helps you organise customers, tasks, quotes and invoices on your device. It does not send messages, collect payments, file taxes or give legal, tax or accounting advice.'],
  ['Your responsibility', 'Review every document before you share it. You are responsible for amounts, taxes and terms, and for meeting the rules that apply to your business.'],
  ['Your data', 'Your data is stored on your device. Keep regular backups; data lost with a device cannot be recovered.'],
  ['Subscriptions', 'When Opero Pro is offered, it will be sold and renewed by the App Store or Google Play under their terms, and can be managed or cancelled there.'],
  ['As is', 'Opero is provided as is during the beta. Features may change.'],
];

export const LICENCES: [string, string][] = [
  ['Instrument Sans, Instrument Serif, Fraunces', 'SIL Open Font License 1.1'],
  ['Ionicons', 'MIT License'],
  ['Expo, React Native and open-source libraries', 'MIT and compatible licences — see package.json'],
];
