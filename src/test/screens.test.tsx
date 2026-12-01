import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { createDemoWorkspace } from '@/features/workspace/demo';
import { createTestDb } from '@/test/node-db';
import { renderWithApp } from '@/test/render';

import Capture from '@/app/capture';
import Customers from '@/app/(tabs)/customers';
import Documents from '@/app/(tabs)/documents';
import Today from '@/app/(tabs)/index';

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
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({}),
  Stack: { Screen: () => null },
  Redirect: () => null,
}));

// Native dialogs: choose the first ("Cancel") button.
beforeEach(() => {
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
    expect(await screen.findByText("You're exploring sample data")).toBeTruthy();
    // Invoice 1: 600 + 250 = 850 outstanding; invoice 2: 350 − 150 paid = 200 → $1,050.00
    expect(await screen.findByText('$1,050.00')).toBeTruthy();
    expect(await screen.findByText('Overdue invoices')).toBeTruthy();
  });

  it('Customers lists and filters', async () => {
    const db = await demoDb();
    await renderWithApp(<Customers />, db);
    expect(await screen.findByText('Sample · Maya Chen')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search customers'), 'haddad');
    await waitFor(() => expect(screen.queryByText('Sample · Maya Chen')).toBeNull());
    expect(screen.getByText('Sample · Omar Haddad')).toBeTruthy();
  });

  it('Documents shows invoices with derived statuses', async () => {
    const db = await demoDb();
    await renderWithApp(<Documents />, db);
    expect(await screen.findByText('Overdue')).toBeTruthy();
    expect(await screen.findByText('Part paid')).toBeTruthy();
  });

  it('Capture: typed instruction → preview → confirm creates records', async () => {
    const db = await demoDb();
    await renderWithApp(<Capture />, db);
    await fireEvent.changeText(await screen.findByLabelText('Instruction'), 'Quote Priya $900 for logo design and remind me Friday at 10');
    await act(async () => await fireEvent.press(screen.getByLabelText('Review')));
    expect(await screen.findByText('Quote draft')).toBeTruthy();
    expect(screen.getByText('New customer')).toBeTruthy();
    await act(async () => await fireEvent.press(screen.getByLabelText('Confirm 3 actions')));
    expect(await screen.findByText('Handled.')).toBeTruthy();
    const docs = await db.all<{ total_minor: number }>("SELECT total_minor FROM documents WHERE status = 'draft'");
    expect(docs.map((d) => d.total_minor)).toContain(90000);
  });

  it('Capture: cancel creates nothing', async () => {
    const db = await demoDb();
    const before = (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM tasks'))!.n;
    await renderWithApp(<Capture />, db);
    await fireEvent.changeText(await screen.findByLabelText('Instruction'), 'Remind me to call Omar tomorrow at 9');
    await act(async () => await fireEvent.press(screen.getByLabelText('Review')));
    expect((await screen.findAllByText('Task')).length).toBeGreaterThan(0);
    await act(async () => await fireEvent.press(screen.getByLabelText('Cancel')));
    expect((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM tasks'))!.n).toBe(before);
  });
});
