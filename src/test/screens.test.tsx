import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { createDemoWorkspace } from '@/features/workspace/demo';
import { createTestDb } from '@/test/node-db';
import { renderWithApp } from '@/test/render';

import Capture from '@/app/capture';
import Customers from '@/app/(tabs)/customers';
import Documents from '@/app/(tabs)/documents';
import Today from '@/app/(tabs)/index';
import CustomerDetail from '@/app/customers/[id]';
import DocumentScreen from '@/app/documents/[id]';
import RecordPayment from '@/app/documents/payment';
import Paywall from '@/app/paywall';
import Billing from '@/app/settings/billing';
import Plans from '@/app/plans';
import Data from '@/app/settings/data';
import ChaseList from '@/app/chase';
import PayScreen from '@/app/documents/pay';
import Remind from '@/app/remind';
import Reports from '@/app/reports';
import SendDocument from '@/app/send';
import Tools from '@/app/tools';
import ItemEditor from '@/app/documents/item';
import { createExpense } from '@/features/expenses/repo';
import { todayLocal } from '@/lib/dates';
import { createCustomer } from '@/features/customers/repo';
import * as docs from '@/features/documents/repo';
import { createWorkspace } from '@/features/workspace/repo';

jest.mock('expo-sqlite', () => ({}));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  scheduleNotificationAsync: jest.fn(async () => 'n1'),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { HIGH: 4 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
  Redirect: () => null,
}));

// Native dialogs: choose the first ("Cancel") button.
beforeEach(() => {
  mockParams = {};
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[0]?.onPress?.());
});

async function demoDb() {
  const db = await createTestDb();
  await createDemoWorkspace(db, { currency: 'USD', locale: 'en-US', timezone: 'America/New_York' });
  return db;
}

describe('screens render with real data', () => {
  it('Today shows computed receivables and sample banner', async () => {
    const db = await demoDb();
    await renderWithApp(<Today />, db);
    expect(await screen.findByText('Sample Studio')).toBeTruthy();
    expect(await screen.findByText('Sample data')).toBeTruthy();
    // Invoice 1: 600 + 250 = 850 outstanding; invoice 2: 350 − 150 paid = 200 → USD 1,050.00
    expect(await screen.findByText('USD 1,050.00')).toBeTruthy();
    expect(await screen.findByText('Outstanding invoices')).toBeTruthy();
    // The next commitment gets the most space.
    expect(await screen.findByText('Overdue follow-up')).toBeTruthy();
    expect(screen.getByText('Call Maya about the overdue invoice')).toBeTruthy();
  });

  it('Customers lists and filters', async () => {
    const db = await demoDb();
    await renderWithApp(<Customers />, db);
    expect(await screen.findByText('Sample · Maya Chen')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search customers'), 'haddad');
    await waitFor(() => expect(screen.queryByText('Sample · Maya Chen')).toBeNull());
    expect(screen.getByText('Sample · Omar Haddad')).toBeTruthy();
  });

  it('Customers opens a customer beside the list on a wide screen', async () => {
    const rn = jest.requireActual<typeof import('react-native')>('react-native');
    const dims = jest.spyOn(rn, 'useWindowDimensions').mockReturnValue({ width: 1100, height: 800, scale: 2, fontScale: 1 });
    try {
      const db = await demoDb();
      await renderWithApp(<Customers />, db);
      expect(await screen.findByText('Choose a customer')).toBeTruthy();
      await fireEvent.press(await screen.findByText('Sample · Maya Chen'));
      expect(await screen.findByRole('header', { name: 'Sample · Maya Chen' })).toBeTruthy();
      const push = jest.requireMock<{ router: { push: jest.Mock } }>('expo-router').router.push;
      expect(push.mock.calls.some(([href]) => String(href).startsWith('/customers/'))).toBe(false);
      expect(screen.queryByText('Choose a customer')).toBeNull();
    } finally {
      dims.mockRestore();
    }
  });

  it('Documents shows invoices with derived statuses', async () => {
    const db = await demoDb();
    await renderWithApp(<Documents />, db);
    // Status pill on the row, plus the Paid / Unpaid / Overdue overview.
    expect((await screen.findAllByText('Overdue')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText(/^Overdue [A-Z]{3} .+ Show overdue invoices$/)).toBeTruthy();
    expect(await screen.findByText('Part paid')).toBeTruthy();
    expect(screen.getByLabelText(/^Unpaid [A-Z]{3} .+ Show unpaid invoices$/)).toBeTruthy();
  });

  it('Capture: typed instruction → preview → confirm creates records', async () => {
    const db = await demoDb();
    await renderWithApp(<Capture />, db);
    await fireEvent.changeText(await screen.findByLabelText('Instruction'), 'Quote Priya $900 for logo design and remind me Friday at 10');
    await act(async () => await fireEvent.press(screen.getByLabelText('Review actions')));
    expect(await screen.findByText('3 proposed actions')).toBeTruthy();
    expect(screen.getByText('Quote draft')).toBeTruthy();
    expect(screen.getByText('New customer')).toBeTruthy();
    expect(screen.getByText('Follow-up task')).toBeTruthy();
    await act(async () => await fireEvent.press(screen.getByLabelText('Create customer, quote and task')));
    expect(await screen.findByText('Handled.')).toBeTruthy();
    const docs = await db.all<{ total_minor: number }>("SELECT total_minor FROM documents WHERE status = 'draft'");
    expect(docs.map((d) => d.total_minor)).toContain(90000);
  });

  it('Capture: cancel creates nothing', async () => {
    const db = await demoDb();
    const before = (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM tasks'))!.n;
    await renderWithApp(<Capture />, db);
    await fireEvent.changeText(await screen.findByLabelText('Instruction'), 'Remind me to call Omar tomorrow at 9');
    await act(async () => await fireEvent.press(screen.getByLabelText('Review actions')));
    expect(await screen.findByText('Follow-up task')).toBeTruthy();
    await act(async () => await fireEvent.press(screen.getByLabelText('Cancel capture')));
    expect((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM tasks'))!.n).toBe(before);
  });
});

describe('ledger screens with the guide\'s reference transaction', () => {
  // Fieldwork Studio · Sarah Malik (Acme Studio) · USD 750 quote → invoice → USD 250 paid.
  async function reference() {
    const db = await createTestDb();
    const ws = await createWorkspace(db, { name: 'Fieldwork Studio', currency: 'USD', locale: 'en-US', timezone: 'America/New_York' });
    const sarah = await createCustomer(db, ws.id, { name: 'Sarah Malik', company: 'Acme Studio' });
    // Dated today so the invoice is never past due when the suite runs (it must read "Part paid").
    const today = new Date().toISOString().slice(0, 10);
    const q = await docs.createDraft(db, ws, { type: 'quote', customerId: sarah.id, items: [{ description: 'Brand identity design', quantity_milli: 1000, unit_price_minor: 75000 }] }, { today });
    await docs.issueDocument(db, ws, q);
    const inv = await docs.convertQuoteToInvoice(db, ws, q, { today });
    await docs.issueDocument(db, ws, inv);
    await docs.recordPayment(db, ws.id, inv, { amount_minor: 25000, paid_on: today, method: 'Bank transfer' });
    return { db, ws, sarah, quoteId: q, invoiceId: inv };
  }

  it('customer page leads with the balance and links history', async () => {
    const { db, sarah } = await reference();
    mockParams = { id: sarah.id };
    await renderWithApp(<CustomerDetail />, db);
    expect(await screen.findByText('Sarah Malik')).toBeTruthy();
    // Hero balance + the invoice row both show the USD 500.00 still due.
    expect((await screen.findAllByText('USD 500.00')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Outstanding · 1 invoice')).toBeTruthy();
    expect(screen.getByText('Next commitment')).toBeTruthy();
    expect(screen.getByText('History')).toBeTruthy();
  });

  it('invoice after payment shows balance due, breakdown and payment history', async () => {
    const { db, invoiceId } = await reference();
    mockParams = { id: invoiceId };
    await renderWithApp(<DocumentScreen />, db);
    expect(await screen.findByText('Balance due')).toBeTruthy();
    expect(screen.getAllByText('USD 500.00').length).toBeGreaterThan(0);
    expect(screen.getByText('Payments received')).toBeTruthy();
    expect(screen.getByText('Payment history')).toBeTruthy();
    expect(screen.getByText('Part paid')).toBeTruthy();
    expect(screen.getByLabelText('Record another payment')).toBeTruthy();
  });

  it('payment sheet previews the balance and records once on double tap', async () => {
    const { db, invoiceId } = await reference();
    mockParams = { documentId: invoiceId };
    await renderWithApp(<RecordPayment />, db);
    expect((await screen.findAllByText('Record payment')).length).toBeGreaterThan(0);
    await fireEvent.changeText(screen.getByLabelText('Amount received · USD'), '200');
    expect(await screen.findByText('Balance after payment: USD 300.00')).toBeTruthy();
    const button = screen.getByLabelText('Record USD 200.00');
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    await waitFor(async () => {
      const n = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM payment_records WHERE document_id = ? AND kind = 'payment'", [invoiceId]);
      expect(n?.n).toBe(2);
    });
  });

  it('paywall never offers a purchase without a real store price', async () => {
    const { db } = await reference();
    mockParams = { reason: 'issue', documentId: 'x' };
    await renderWithApp(<Paywall />, db);
    expect(await screen.findByText('Issue more documents')).toBeTruthy();
    expect(await screen.findByText('Plans unavailable')).toBeTruthy();
    expect(screen.getByLabelText('Subscribe').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText('Keep draft')).toBeTruthy();
  });

  it('billing shows usage counted once per issued document', async () => {
    const { db } = await reference();
    await renderWithApp(<Billing />, db);
    expect(await screen.findByText('Opero Free')).toBeTruthy();
    // No prices or purchase controls while purchases aren't connected.
    expect(screen.queryByText(/\$9\.99/)).toBeNull();
    expect(screen.queryByText('Restore purchases')).toBeNull();
    expect(await screen.findByText('Issued this month')).toBeTruthy();
  });

  it('plans compares Free and Pro, says purchases are not open and offers no purchase button', async () => {
    const db = await demoDb();
    await renderWithApp(<Plans />, db);
    expect(await screen.findByText('$79.99 a year')).toBeTruthy();
    expect(screen.getByText('Opero Pro · list price')).toBeTruthy();
    expect(screen.getByText(/Purchases aren’t available in this version of the app/)).toBeTruthy();
    expect(screen.queryByText('Upgrade to Pro')).toBeNull();
    fireEvent.press(screen.getByText('Monthly'));
    expect(await screen.findByText('$9.99 a month')).toBeTruthy();
    expect(screen.getByLabelText('Payment link and QR on invoices: Free not included, Pro included')).toBeTruthy();
  });

  it('data & backup shows that no export has been made', async () => {
    const { db } = await reference();
    await renderWithApp(<Data />, db);
    expect(await screen.findByText('Never — export one now')).toBeTruthy();
    expect(screen.getByLabelText('Export business backup')).toBeTruthy();
  });
});

describe('money screens', () => {
  async function money() {
    const db = await createTestDb();
    const ws = await createWorkspace(db, { name: 'Fieldwork Studio', currency: 'USD', locale: 'en-US', timezone: 'America/New_York', payment_link: 'https://buy.stripe.com/test_1' });
    const sarah = await createCustomer(db, ws.id, { name: 'Sarah Malik', phone: '+44 7700 900123' });
    const today = todayLocal(ws.timezone);
    // An invoice issued long ago is overdue whatever day the suite runs.
    const inv = await docs.createDraft(db, ws, { type: 'invoice', customerId: sarah.id, items: [{ description: 'Brand identity design', quantity_milli: 1000, unit_price_minor: 75000 }], issueDate: '2026-01-05' }, { today: '2026-01-05' });
    await docs.issueDocument(db, ws, inv);
    await docs.recordPayment(db, ws.id, inv, { amount_minor: 25000, paid_on: today });
    await createExpense(db, ws.id, { spent_on: today, amount_minor: 4000, currency: 'USD', category: 'Software & subscriptions', customer_id: sarah.id });
    return { db, ws, inv };
  }

  it('Get paid lists the overdue invoice and drafts a WhatsApp reminder with the payment link', async () => {
    const { db, inv } = await money();
    await renderWithApp(<ChaseList />, db);
    expect(await screen.findByText('Sarah Malik')).toBeTruthy();
    expect(screen.getByText(/Overdue · 1/)).toBeTruthy();
    mockParams = { documentId: inv };
    await renderWithApp(<Remind />, db);
    expect(await screen.findByText('Open in WhatsApp')).toBeTruthy();
    expect(screen.getByDisplayValue(/Pay online: https:\/\/buy\.stripe\.com\/test_1/)).toBeTruthy();
  });

  it('send lists apps with logos, fills the message and marks as sent only when asked', async () => {
    const { db, inv } = await money();
    mockParams = { documentId: inv };
    await renderWithApp(<SendDocument />, db);
    expect(await screen.findByText('Send invoice')).toBeTruthy();
    expect(await screen.findByLabelText(/Send with WhatsApp\. Message with payment link/)).toBeTruthy();
    expect(screen.getByLabelText(/Send with Email/)).toBeTruthy();
    expect(screen.getByLabelText(/Send with Text message\. Message with link · to \+44 7700 900123/)).toBeTruthy();
    expect(screen.getByLabelText(/Send with Slack & more apps/)).toBeTruthy();
    expect(screen.getByDisplayValue(/Hi Sarah,[\s\S]*USD 500\.00 left to pay[\s\S]*Pay online: https:\/\/buy\.stripe\.com\/test_1/)).toBeTruthy();
    expect((await docs.getDocument(db, inv))!.status).toBe('issued');
    await fireEvent.press(screen.getByText('Already sent it another way? Mark as sent'));
    await waitFor(async () => expect((await docs.getDocument(db, inv))!.status).toBe('sent'));
  });

  it('business tools price a job from a target margin', async () => {
    const { db } = await money();
    await renderWithApp(<Tools />, db);
    await fireEvent.press(await screen.findByText('Target margin'));
    await fireEvent.changeText(screen.getByLabelText(/Your cost/), '60');
    await fireEvent.changeText(screen.getByLabelText(/Margin you want/), '40');
    expect((await screen.findAllByText('USD 100.00')).length).toBeGreaterThan(0);
    expect(screen.getByText('Margin 40% · Markup 66.67%')).toBeTruthy();
  });

  it('a quote shows private profit from line costs and the line editor previews it', async () => {
    const { db, ws } = await money();
    const q = await docs.createDraft(db, ws, { type: 'quote', items: [
      { description: 'Kitchen fit', quantity_milli: 1000, unit_price_minor: 200000, cost_minor: 120000 },
      { description: 'Callout', quantity_milli: 1000, unit_price_minor: 5000 },
    ] }, { today: '2026-12-08' });
    mockParams = { id: q };
    await renderWithApp(<DocumentScreen />, db);
    expect(await screen.findByText('Your profit')).toBeTruthy();
    expect(screen.getByLabelText('Profit: USD 850.00')).toBeTruthy();
    expect(screen.getByText('41.46% margin')).toBeTruthy();
    expect(screen.getByText('1 line has no cost yet, so profit may be lower.')).toBeTruthy();
    screen.unmount();

    const line = (await docs.getDocument(db, q))!.items[1]!;
    mockParams = { documentId: q, itemId: line.id };
    await renderWithApp(<ItemEditor />, db);
    await waitFor(() => expect(screen.getByDisplayValue('Callout')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText(/Your cost per unit/), '20');
    expect(await screen.findByLabelText('Profit on this line: $30.00')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save line'));
    await waitFor(async () => expect((await docs.getDocument(db, q))!.items[1]!.cost_minor).toBe(2000));
  });

  it('business tools price a job from hours, materials and a margin', async () => {
    const { db } = await money();
    await renderWithApp(<Tools />, db);
    await fireEvent.press(await screen.findByText('Job'));
    await fireEvent.changeText(screen.getByLabelText(/^Hours/), '7.5');
    await fireEvent.changeText(screen.getByLabelText(/Cost of an hour/), '40');
    await fireEvent.changeText(screen.getByLabelText(/Materials/), '150');
    await fireEvent.changeText(screen.getByLabelText(/Other costs/), '50');
    await fireEvent.changeText(screen.getByLabelText(/Margin/), '37.5');
    await fireEvent.changeText(screen.getByLabelText(/Tax/), '20');
    expect(await screen.findByText('USD 800.00')).toBeTruthy();
    expect(screen.getByLabelText('Customer pays: USD 960.00')).toBeTruthy();
  });

  it('pay screen shows the QR code and balance', async () => {
    const { db, inv } = await money();
    mockParams = { id: inv };
    await renderWithApp(<PayScreen />, db);
    expect(await screen.findByText('Pay online')).toBeTruthy();
    expect(screen.getByLabelText('QR code for the payment link')).toBeTruthy();
    expect(screen.getByText('USD 500.00')).toBeTruthy();
  });

  it('reports show cash profit per currency', async () => {
    const { db } = await money();
    await renderWithApp(<Reports />, db);
    expect(await screen.findByText('Received')).toBeTruthy();
    expect(screen.getAllByText('USD 250.00').length).toBeGreaterThan(0);
    expect(screen.getByText('USD 210.00')).toBeTruthy(); // 250 received − 40 expenses
    expect(screen.getByText('Profit by customer')).toBeTruthy();
  });
});
