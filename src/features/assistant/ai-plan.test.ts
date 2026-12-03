import { planToProposal, type AiPlan } from './ai-plan';
import { createGeminiProvider, type TokenStore } from './gemini-provider';
import { parseWithProviders } from './provider';
import { validateProposal } from './schema';

const ctx = { currency: 'GBP', timezone: 'Europe/London', now: new Date('2026-12-02T12:00:00Z'), locale: 'en-GB' }; // a Wednesday

const empty: AiPlan = { intent: '', customers: [], documents: [], tasks: [], notes: [], emails: [], search: null, missing: [], question: null };
const plan = (p: Partial<AiPlan>): AiPlan => ({ ...empty, ...p });
const convert = (text: string, p: Partial<AiPlan>) => {
  const proposal = planToProposal(plan(p), text, ctx);
  expect(validateProposal(proposal).ok).toBe(true);
  return proposal;
};

describe('planToProposal', () => {
  it('turns a quote with a follow-up into the same actions the offline parser would', () => {
    const text = 'Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up';
    const p = convert(text, {
      intent: 'create quote',
      documents: [{ type: 'quote', customer_name: 'Sarah Malik', currency: 'USD', title: 'Brand identity design', items: [{ description: 'Brand identity design', quantity: '1', unit_price: '750' }] }],
      tasks: [{ title: 'Follow up on quote for Sarah Malik', when: 'Friday at 10 AM', customer_name: null, document_index: 0, remind: true }],
    });
    expect(p.actions).toEqual([
      { type: 'create_quote_draft', ref: 'd1', customer: { kind: 'unresolved', name: 'Sarah Malik', candidates: [] }, currency: 'USD', title: 'Brand identity design', items: [{ description: 'Brand identity design', quantity_milli: 1000, unit_price_minor: 75_000 }] },
      { type: 'create_task', title: 'Follow up on quote for Sarah Malik', due_at: '2026-12-04T10:00:00.000Z', reminder_at: '2026-12-04T10:00:00.000Z', customer: { kind: 'unresolved', name: 'Sarah Malik', candidates: [] }, document_ref: 'd1' },
    ]);
    expect(p.missing_fields).toEqual([]);
  });

  it('drops a price, currency or quantity that is not in the user’s words', () => {
    const p = convert('Invoice Jun Park for the website build', {
      documents: [{ type: 'invoice', customer_name: 'Jun Park', currency: 'EUR', title: null, items: [{ description: 'Website build', quantity: '3', unit_price: '1200' }] }],
    });
    const doc = p.actions[0]!;
    expect(doc).toMatchObject({ currency: 'GBP', items: [{ quantity_milli: 1000, unit_price_minor: 0 }] });
    expect(p.missing_fields).toContain('amount');
    expect(p.assumptions.join(' ')).toContain('left empty');
  });

  it('accepts a unit price whose line total is what the user said, and number words', () => {
    const p = convert('Invoice Ana two logos for £400 total', {
      documents: [{ type: 'invoice', customer_name: 'Ana', currency: 'GBP', title: null, items: [{ description: 'Logo', quantity: '2', unit_price: '200' }] }],
    });
    expect(p.actions[0]).toMatchObject({ currency: 'GBP', items: [{ quantity_milli: 2000, unit_price_minor: 20_000 }] });
  });

  it('uses the currency written in the text when the model leaves it out', () => {
    const p = convert('quote tom 1,200 dollars for photography', {
      documents: [{ type: 'quote', customer_name: 'Tom', currency: null, title: null, items: [{ description: 'photography', quantity: '1', unit_price: '1200' }] }],
    });
    expect(p.actions[0]).toMatchObject({ currency: 'USD', customer: { name: 'Tom' }, items: [{ description: 'Photography', unit_price_minor: 120_000 }] });
  });

  it('keeps contact details only when they were typed', () => {
    const p = convert('Add customer Omar Khan, omar@khan.io', {
      customers: [{ name: 'Omar Khan', company: 'Khan Studio', email: 'omar@khan.io', phone: '+44 7700 900123' }],
    });
    expect(p.actions).toEqual([{ type: 'create_customer', ref: 'c1', name: 'Omar Khan', company: null, email: 'omar@khan.io', phone: null }]);
    expect(p.assumptions.join(' ')).toContain('Phone for Omar Khan left empty');
  });

  it('never picks a customer whose name the user did not say', () => {
    const p = convert('Remind me to send the contract tomorrow', {
      tasks: [{ title: 'Send the contract', when: 'tomorrow', customer_name: 'Sarah Malik', document_index: null, remind: true }],
    });
    expect(p.actions[0]).toMatchObject({ type: 'create_task', customer: null, due_at: '2026-12-03T09:00:00.000Z' });
    expect(p.missing_fields).toContain('customer');
  });

  it('accepts a reworded date only when it means the same moment as the user’s words', () => {
    const ok = convert('remind me fri 10am to call Omar', {
      tasks: [{ title: 'Call Omar', when: 'Friday at 10 AM', customer_name: 'Omar', document_index: null, remind: true }],
    });
    expect(ok.actions[0]).toMatchObject({ due_at: '2026-12-04T10:00:00.000Z' });
    const bad = convert('remind me to call Omar', {
      tasks: [{ title: 'Call Omar', when: 'tomorrow at 9', customer_name: 'Omar', document_index: null, remind: true }],
    });
    expect(bad.actions[0]).toMatchObject({ due_at: null, reminder_at: null });
    expect(bad.missing_fields).toContain('date');
  });

  it('keeps five actions, unlinks tasks from dropped documents and passes questions through', () => {
    const text = 'Invoices for Ana £100, Ben £200, Cy £300, Di £400, Ed £500 and remind me Monday';
    const docs = ['Ana', 'Ben', 'Cy', 'Di', 'Ed'].map((n, i) => ({ type: 'invoice' as const, customer_name: n, currency: 'GBP', title: null, items: [{ description: 'Work', quantity: '1', unit_price: String((i + 1) * 100) }] }));
    const p = convert(text, { documents: docs, tasks: [{ title: 'Chase Ed', when: 'Monday', customer_name: 'Ed', document_index: 4, remind: true }], question: 'Should these be one invoice each?' });
    expect(p.actions).toHaveLength(5);
    expect(p.assumptions).toContain('Only the first 5 actions were kept.');
    expect(p.clarification_question).toBe('Should these be one invoice each?');
  });

  it('maps searches, notes and email drafts', () => {
    const p = convert('Who owes me money? Note for Sarah: prefers WhatsApp. Write a payment reminder for Sarah', {
      search: { kind: 'outstanding', query: 'money' },
      notes: [{ customer_name: 'Sarah', body: 'prefers WhatsApp' }],
      emails: [{ template: 'invoice_reminder', customer_name: 'Sarah' }],
    });
    expect(p.actions.map((a) => a.type)).toEqual(['create_note', 'draft_email', 'search_records']);
    expect(p.actions[0]).toMatchObject({ body: 'Prefers WhatsApp' });
    expect(p.actions[2]).toMatchObject({ kind: 'outstanding', query: '' });
  });

  it('rejects anything that is not a plan', () => {
    expect(() => planToProposal({ actions: [{ type: 'delete_customer' }] }, 'x', ctx)).toThrow('Invalid AI plan');
    expect(() => planToProposal({ ...empty, emails: [{ template: 'send_now', customer_name: null }] }, 'x', ctx)).toThrow();
  });
});

describe('Opero AI provider', () => {
  const config = { endpoint: 'https://ai.example.com/assist', firebaseApiKey: 'public-web-key' };
  const memoryStore = (): TokenStore & { value: string | null } => {
    const s = { value: null as string | null, get: async () => s.value, set: async (t: string | null) => void (s.value = t) };
    return s;
  };
  const json = (status: number, body: unknown) => ({ status, json: async () => body }) as Response;
  const goodPlan = plan({ search: { kind: 'outstanding', query: '' } });

  it('signs in anonymously, sends only the text and locale, and returns a checked proposal', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const responses = [json(200, { idToken: 'id-1', refreshToken: 'r-1', expiresIn: '3600' }), json(200, { version: 1, plan: goodPlan })];
    const store = memoryStore();
    const provider = createGeminiProvider({ config, store, fetch: (async (url: string, init: RequestInit) => (calls.push({ url, init }), responses.shift()!)) as unknown as typeof fetch });
    const out = await parseWithProviders('Who owes me money?', ctx, provider);
    expect(out.providerId).toBe('opero-ai@1');
    expect(out.proposal.actions).toEqual([{ type: 'search_records', kind: 'outstanding', query: '' }]);
    expect(calls[0]!.url).toContain('accounts:signUp?key=public-web-key');
    expect(calls[1]!.init.headers).toMatchObject({ Authorization: 'Bearer id-1' });
    expect(JSON.parse(String(calls[1]!.init.body))).toEqual({ text: 'Who owes me money?', locale: 'en-GB' });
    expect(store.value).toBe('r-1');
  });

  it('refreshes once on 401 and falls back to the offline parser when the quota is used up', async () => {
    const store = memoryStore();
    store.value = 'r-old';
    const responses = [
      json(200, { id_token: 'id-a', refresh_token: 'r-old', expires_in: '3600' }),
      json(401, { error: { code: 'unauthenticated', message: 'expired' } }),
      json(200, { id_token: 'id-b', refresh_token: 'r-new', expires_in: '3600' }),
      json(429, { error: { code: 'quota', message: "You've used this month's 50 AI requests." } }),
    ];
    const provider = createGeminiProvider({ config, store, fetch: (async () => responses.shift()!) as unknown as typeof fetch });
    await expect(provider.parse('hi', ctx, new AbortController().signal)).rejects.toMatchObject({ code: 'quota' });
    expect(store.value).toBe('r-new');

    const offline = createGeminiProvider({ config, store, fetch: (async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch });
    const out = await parseWithProviders('Remind me to call Omar tomorrow at 9', ctx, offline);
    expect(out.providerId).toBe('opero-rules@1');
    expect(out.fallbackReason).toBe('Opero AI needs an internet connection. Used the offline parser instead.');
    expect(out.proposal.actions[0]).toMatchObject({ type: 'create_task' });
  });

  it('treats an invalid plan from the server as unavailable', async () => {
    const responses = [json(200, { idToken: 'id', refreshToken: 'r', expiresIn: '3600' }), json(200, { plan: { actions: [{ type: 'mark_paid' }] } })];
    const provider = createGeminiProvider({ config, store: memoryStore(), fetch: (async () => responses.shift()!) as unknown as typeof fetch });
    const out = await parseWithProviders('Mark Sarah paid', ctx, provider);
    expect(out.providerId).toBe('opero-rules@1');
    expect(out.fallbackReason).toContain('offline parser');
  });
});
