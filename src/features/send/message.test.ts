import { buildSendMessage, internationalDigits, sendSubject, type SendDoc } from './message';
import { availableTargets, canAttachPdf } from './targets';

const ctx = { businessName: 'Studio Nine', senderName: 'Ali', locale: 'en-US', today: '2026-12-08' };
const invoice: SendDoc = {
  type: 'invoice', status: 'issued', number: 'INV-0012', title: 'Website redesign', currency: 'USD',
  total_minor: 45000, due_date: '2026-12-20', payment_link: 'https://pay.example.com/inv12', paid_minor: 0, deposit_minor: 0,
};

describe('buildSendMessage', () => {
  it('invoice: amount, due date, payment link and sign-off from records only', () => {
    const m = buildSendMessage(invoice, { name: 'Sara Khan' }, ctx);
    expect(m).toContain('Hi Sara,');
    expect(m).toContain('invoice INV-0012 for Website redesign');
    expect(m).toContain('USD 450.00');
    expect(m).toContain('due Dec 20, 2026');
    expect(m).toContain('Pay online: https://pay.example.com/inv12');
    expect(m).toContain('The PDF is attached.');
    expect(m.endsWith('Thanks,\nAli · Studio Nine')).toBe(true);
  });

  it('says the document is attached as an image when sending a picture', () => {
    const m = buildSendMessage(invoice, { name: 'Sara Khan' }, { ...ctx, attachment: 'image' });
    expect(m).toContain('The invoice is attached as an image.');
    expect(m).not.toContain('PDF');
  });

  it('leaves out what is unknown instead of guessing', () => {
    const m = buildSendMessage({ ...invoice, title: null, due_date: null, payment_link: null }, null, { ...ctx, senderName: null });
    expect(m.startsWith('Hi, here')).toBe(true);
    expect(m).not.toMatch(/due|Pay online|undefined|null/);
    expect(m.endsWith('Thanks,\nStudio Nine')).toBe(true);
  });

  it('part paid shows the balance; deposit due asks for the deposit', () => {
    expect(buildSendMessage({ ...invoice, paid_minor: 15000 }, { name: 'Sara' }, ctx)).toContain('USD 300.00 left to pay after USD 150.00 received');
    expect(buildSendMessage({ ...invoice, deposit_minor: 10000 }, { name: 'Sara' }, ctx)).toContain('please pay the deposit of USD 100.00');
  });

  it('paid in full reads as a receipt with no payment request', () => {
    const m = buildSendMessage({ ...invoice, paid_minor: 45000 }, { name: 'Sara' }, ctx);
    expect(m).toContain('paid in full');
    expect(m).not.toContain('Pay online');
  });

  it('quote: total, validity and deposit', () => {
    const m = buildSendMessage({ ...invoice, type: 'quote', number: 'Q-0007', due_date: '2026-12-31', deposit_minor: 20000 }, { name: 'Sample · Omar Ali' }, ctx);
    expect(m).toContain('Hi Omar,');
    expect(m).toContain('quote Q-0007');
    expect(m).toContain('valid until Dec 31, 2026');
    expect(m).toContain('A deposit of USD 200.00 confirms the booking.');
  });

  it('subject', () => {
    expect(sendSubject(invoice, 'Studio Nine')).toBe('Invoice INV-0012 · Website redesign · Studio Nine');
  });
});

describe('internationalDigits', () => {
  it('only numbers with a country prefix open a chat directly', () => {
    expect(internationalDigits('+44 7700 900123')).toBe('447700900123');
    expect(internationalDigits('0044 7700 900123')).toBe('447700900123');
    expect(internationalDigits('07700 900123')).toBeNull();
    expect(internationalDigits(null)).toBeNull();
  });
});

describe('targets without the native share module (tests, Expo Go)', () => {
  it('offers link-based targets and says the PDF cannot be attached', async () => {
    expect(canAttachPdf()).toBe(false);
    expect(await availableTargets()).toEqual(['whatsapp', 'email', 'sms', 'more']);
  });
});
