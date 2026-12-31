import { describe, expect, it } from 'vitest';
import { newInvoice } from './invoice';
import {
  dashboardStats,
  duplicateInvoice,
  generateNextRecurring,
  isOverdue,
  mailtoReminder,
  nextRecurringDate,
  reminderText,
  sendEmailReminder,
  whatsappReminderLink,
} from './reminders';
import { emptyPayee } from './storage';

const mk = (o: object) => ({
  ...newInvoice(),
  lineItems: [{ description: 'x', quantity: 1, unitPrice: 100 }],
  ...o,
});
const now = new Date(2025, 5, 15, 12);

describe('reminders', () => {
  it('builds whatsapp and mailto links', () => {
    const inv = mk({ id: 'R1', clientName: 'Bob', dueDate: '2025-06-01', status: 'sent', clientEmail: 'bob@x.com' });
    const text = reminderText(inv, { ...emptyPayee, name: 'Ada' }, 'https://x/#/invoice/t', now);
    expect(text).toContain('was due on 2025-06-01');
    expect(text).toContain('https://x/#/invoice/t');
    expect(whatsappReminderLink(text)).toMatch(/^https:\/\/wa\.me\/\?text=Hi%20Bob/);
    const m = mailtoReminder(inv, text);
    expect(m).toMatch(/^mailto:bob@x\.com\?subject=Reminder%3A%20invoice%20R1&body=/);
  });
  it('email sending is a no-op without a key', async () => {
    expect(await sendEmailReminder('a@b.c', 's', 't', {})).toBe(false);
  });
  it('detects overdue', () => {
    expect(isOverdue(mk({ status: 'sent', dueDate: '2025-06-14' }), now)).toBe(true);
    expect(isOverdue(mk({ status: 'sent', dueDate: '2025-06-15' }), now)).toBe(false);
    expect(isOverdue(mk({ status: 'paid', dueDate: '2025-01-01' }), now)).toBe(false);
  });
});

describe('dashboardStats', () => {
  it('sums by currency and picks recent', () => {
    const invs = [
      mk({ id: 'a', status: 'sent', currency: 'USD', createdAt: '2025-06-10T00:00:00' }),
      mk({ id: 'b', status: 'sent', currency: 'USD', dueDate: '2025-06-01', createdAt: '2025-06-11T00:00:00' }),
      mk({ id: 'c', status: 'paid', currency: 'USD', createdAt: '2025-06-12T00:00:00' }),
      mk({ id: 'd', status: 'paid', currency: 'USD', createdAt: '2025-04-12T00:00:00' }),
      mk({ id: 'e', status: 'draft', currency: 'NGN', createdAt: '2025-06-13T00:00:00' }),
    ];
    const s = dashboardStats(invs, now, 2);
    expect(s.outstanding).toEqual({ USD: 20000 });
    expect(s.overdue).toEqual({ USD: 10000 });
    expect(s.overdueCount).toBe(1);
    expect(s.paidThisMonth).toEqual({ USD: 10000 });
    expect(s.recent.map((i) => i.id)).toEqual(['e', 'c']);
  });
});

describe('duplicate and recurring', () => {
  it('duplicates as a fresh draft', () => {
    const src = mk({ id: 'S', status: 'paid', dueDate: '2025-01-01', publicToken: 'old', clientName: 'Z' });
    const d = duplicateInvoice(src, now);
    expect(d.id).not.toBe('S');
    expect(d).toMatchObject({ status: 'draft', dueDate: '', clientName: 'Z' });
    expect(d.publicToken).not.toBe('old');
    d.lineItems[0].quantity = 9;
    expect(src.lineItems[0].quantity).toBe(1);
  });
  it('computes next dates', () => {
    expect(nextRecurringDate('2025-01-31', 'monthly')).toBe('2025-02-28');
    expect(nextRecurringDate('2024-01-31', 'monthly')).toBe('2024-02-29');
    expect(nextRecurringDate('2025-12-15', 'monthly')).toBe('2026-01-15');
    expect(nextRecurringDate('2025-06-28', 'weekly')).toBe('2025-07-05');
    expect(nextRecurringDate('2025-06-28', 'none')).toBeNull();
  });
  it('generates the next recurring invoice', () => {
    expect(generateNextRecurring(mk({ recurring: 'none' }), now)).toBeNull();
    const n = generateNextRecurring(mk({ recurring: 'monthly', dueDate: '2025-06-30' }), now);
    expect(n).toMatchObject({ dueDate: '2025-07-30', status: 'draft', recurring: 'monthly' });
  });
});
