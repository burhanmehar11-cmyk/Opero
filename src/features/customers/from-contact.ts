import { Platform } from 'react-native';

import { AppError } from '@/lib/errors';

export interface ContactCard {
  name: string | null;
  company: string | null;
  emails: { label?: string; address?: string }[];
  phones: { label?: string; number?: string }[];
  addresses: { street?: string; city?: string; region?: string; state?: string; postcode?: string; country?: string }[];
}

export interface CustomerFields {
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  address?: string;
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/**
 * Turns the phone contact the user picked into customer fields. Only what the contact holds is
 * returned (never guessed); the first mobile number wins, then the first number; the first email.
 */
export function customerFromContact(c: ContactCard): CustomerFields {
  const out: CustomerFields = {};
  const name = clean(c.name);
  const company = clean(c.company);
  if (name) out.name = name;
  else if (company) out.name = company;
  if (company && company !== out.name) out.company = company;
  const email = c.emails.map((e) => clean(e.address)).find((e) => e.includes('@'));
  if (email) out.email = email;
  const phones = c.phones.filter((p) => clean(p.number));
  const phone = phones.find((p) => /mobile|cell/i.test(p.label ?? '')) ?? phones[0];
  if (phone) out.phone = clean(phone.number);
  const a = c.addresses[0];
  if (a) {
    const cityLine = [clean(a.postcode), clean(a.city)].filter(Boolean).join(' ');
    const lines = [clean(a.street), cityLine, clean(a.region ?? a.state), clean(a.country)].filter(Boolean);
    if (lines.length) out.address = lines.join('\n');
  }
  return out;
}

export const contactImportAvailable = Platform.OS === 'android' || Platform.OS === 'ios';

/**
 * Opens the phone's own contact picker (read-only; Opero never writes to contacts).
 * Resolves null when the user backs out.
 */
export async function pickContact(): Promise<CustomerFields | null> {
  const Contacts = await import('expo-contacts');
  const perm = await Contacts.requestPermissionsAsync();
  if (!perm.granted) throw new AppError('validation', 'Contacts access is off. Allow it in your phone’s settings, or type the details instead.');
  const contact = await Contacts.Contact.presentPicker();
  if (!contact) return null;
  const [name, company, emails, phones, addresses] = await Promise.all([
    contact.getFullName().catch(() => null),
    contact.getCompany().catch(() => null),
    contact.getEmails().catch(() => []),
    contact.getPhones().catch(() => []),
    contact.getAddresses().catch(() => []),
  ]);
  return customerFromContact({ name, company, emails, phones, addresses });
}
