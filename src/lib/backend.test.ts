import { beforeEach, describe, expect, it } from 'vitest';
import { createBackend, LocalBackend, rowToInvoice, rowToPayee } from './backend';
import { readEnv } from './env';
import { newInvoice } from './invoice';
import { activateLicense, isValidLicenseCode, makeLicenseCode, mapLimitError, usageLabel, isUnlocked } from './limits';
import { canCreate, saveInvoice } from './storage';

beforeEach(() => localStorage.clear());

describe('createBackend', () => {
  it('falls back to local without env and in demo mode', () => {
    expect(createBackend(readEnv({})).kind).toBe('local');
    expect(createBackend(readEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k', VITE_DEMO_MODE: '1' })).kind).toBe('local');
    expect(createBackend(readEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' })).kind).toBe('supabase');
  });
});

describe('LocalBackend', () => {
  it('saves, lists, fetches by token, marks paid, enforces the limit', async () => {
    const b = new LocalBackend();
    const now = new Date(2025, 0, 5);
    const invs = [0, 1, 2].map((i) => ({ ...newInvoice(), id: `I${i}`, status: 'sent' as const }));
    for (const i of invs) expect(await b.saveInvoice(i, now)).toEqual({ ok: true });
    expect(await b.saveInvoice({ ...newInvoice(), id: 'I3' }, now)).toEqual({ ok: false, reason: 'limit' });
    expect(await b.listInvoices()).toHaveLength(3);
    expect((await b.getInvoiceByToken(invs[0].publicToken))?.invoice.id).toBe('I0');
    expect(await b.getInvoiceByToken('nope')).toBeNull();
    expect(await b.markPaid(invs[0].publicToken)).toBe(true);
    expect(await b.markPaid(invs[0].publicToken)).toBe(false);
    expect((await b.getUsage(now)).count).toBe(3);
  });
});

describe('freemium limit and license', () => {
  const now = new Date(2025, 0, 15);
  const fill = () => [0, 1, 2].forEach((i) => saveInvoice({ ...newInvoice(), id: `F${i}` }, now));
  it('blocks the 4th invoice, rolls over next month', () => {
    fill();
    expect(canCreate(now)).toBe(false);
    expect(canCreate(new Date(2025, 1, 1))).toBe(true);
    expect(canCreate(new Date(2026, 0, 1))).toBe(true);
  });
  it('unlocks with a valid license code only', () => {
    fill();
    const code = makeLicenseCode('ABCD2345');
    expect(code).toMatch(/^SI-ABCD-2345-[A-Z2-9]{4}$/);
    expect(isValidLicenseCode(code)).toBe(true);
    expect(isValidLicenseCode(code.toLowerCase())).toBe(true);
    expect(isValidLicenseCode('SI-ABCD-2345-AAAA')).toBe(false);
    expect(isValidLicenseCode('garbage')).toBe(false);
    expect(activateLicense('SI-ABCD-2345-AAAA')).toBe(false);
    expect(isUnlocked()).toBe(false);
    expect(activateLicense(code)).toBe(true);
    expect(isUnlocked()).toBe(true);
    expect(canCreate(now)).toBe(true);
    expect(saveInvoice({ ...newInvoice(), id: 'F9' }, now)).toBe(true);
  });
  it('labels usage', () => {
    expect(usageLabel(2, false)).toBe('2/3 free invoices used this month');
    expect(usageLabel(5, false)).toBe('3/3 free invoices used this month');
    expect(usageLabel(2, true)).toMatch(/Unlimited/);
  });
  it('maps database limit errors', () => {
    expect(mapLimitError({ code: 'P0001', message: 'free_limit_reached' })).toEqual({ ok: false, reason: 'limit' });
    expect(mapLimitError({ message: 'boom' })).toMatchObject({ ok: false, reason: 'error' });
    expect(mapLimitError(null)).toEqual({ ok: true });
  });
});

describe('row mapping', () => {
  it('maps invoice and payee rows', () => {
    const inv = rowToInvoice(
      { number: 'A1', client_name: 'Acme', currency: 'NGN', tax_rate: 7.5, status: 'sent', due_date: '2025-03-01', deposit_percent: 40, public_token: 't', created_at: '2025-01-01T00:00:00Z' },
      [{ description: 'x', quantity: '2', unit_price: '10.50' }],
    );
    expect(inv).toMatchObject({ id: 'A1', depositPercent: 40, dueDate: '2025-03-01', recurring: 'none' });
    expect(inv.lineItems[0]).toEqual({ description: 'x', quantity: 2, unitPrice: 10.5 });
    expect(rowToPayee({ name: 'Me', paystack_link: 'https://p' })).toMatchObject({ name: 'Me', paystackLink: 'https://p', plan: 'free' });
  });
});
