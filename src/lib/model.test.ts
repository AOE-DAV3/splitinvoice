import { beforeEach, describe, expect, it } from 'vitest';
import { getStatus, newInvoice, normalizeInvoice } from './invoice';
import { isValidToken, newPublicToken, parsePortalHash, portalPath } from './token';
import { decodeInvoice, encodeInvoice } from './share';
import { emptyPayee, loadInvoices } from './storage';
import { backendEnabled, readEnv } from './env';

beforeEach(() => localStorage.clear());

describe('token', () => {
  it('is >=128 bits base64url and unique', () => {
    const set = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const t = newPublicToken();
      expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(t.length).toBeGreaterThanOrEqual(22); // 16 bytes
      set.add(t);
    }
    expect(set.size).toBe(200);
  });
  it('parses portal hash routes', () => {
    const t = newPublicToken();
    expect(isValidToken(t)).toBe(true);
    expect(parsePortalHash(portalPath(t))).toBe(t);
    expect(parsePortalHash('#/invoice/short')).toBeNull();
    expect(parsePortalHash('#/view/' + t)).toBeNull();
    expect(parsePortalHash('#/pay/' + t)).toBeNull();
    expect(portalPath(t)).toBe('#/invoice/' + t);
    expect(parsePortalHash('#/invoice/' + t + '/x')).toBeNull();
  });
});

describe('invoice model', () => {
  it('derives overdue only for sent invoices past due', () => {
    const inv = { ...newInvoice(), status: 'sent' as const, dueDate: '2025-01-10' };
    expect(getStatus(inv, new Date(2025, 0, 10, 12))).toBe('sent');
    expect(getStatus(inv, new Date(2025, 0, 11, 1))).toBe('overdue');
    expect(getStatus({ ...inv, status: 'paid' }, new Date(2026, 0, 1))).toBe('paid');
    expect(getStatus({ ...inv, status: 'draft' }, new Date(2026, 0, 1))).toBe('draft');
    expect(getStatus({ ...inv, dueDate: '' }, new Date(2026, 0, 1))).toBe('sent');
  });
  it('loads legacy stored invoices with defaults', () => {
    localStorage.setItem(
      'splitinvoice.invoices',
      JSON.stringify([{ id: 'OLD', clientName: 'A', lineItems: [], taxRate: 0, currency: 'USD', status: 'sent', createdAt: '2024-01-01' }]),
    );
    const [inv] = loadInvoices();
    expect(inv).toMatchObject({ dueDate: '', depositPercent: 0, notes: '', recurring: 'none' });
  });
  it('decodes legacy shared links and round-trips new fields', () => {
    const legacy = btoa(
      JSON.stringify({
        invoice: { id: 'O', clientName: 'A', lineItems: [], taxRate: 0, currency: 'USD', status: 'sent', createdAt: 'x' },
        payee: { name: 'Me' },
      }),
    ).replace(/=+$/, '');
    const d = decodeInvoice(legacy);
    expect(d?.invoice.recurring).toBe('none');
    expect(d?.payee.name).toBe('Me');
    expect(d?.payee.plan).toBe('free');
    const inv = { ...newInvoice(), depositPercent: 30, notes: 'hi', dueDate: '2025-02-01' };
    const back = decodeInvoice(encodeInvoice({ invoice: inv, payee: { ...emptyPayee, paystackLink: 'https://p' } }));
    expect(back?.invoice).toMatchObject({ depositPercent: 30, notes: 'hi', dueDate: '2025-02-01' });
    expect(back?.payee.paystackLink).toBe('https://p');
  });
  it('clamps deposit on normalize', () => {
    expect(normalizeInvoice({ ...newInvoice(), depositPercent: 500 }).depositPercent).toBe(100);
  });
});

describe('env', () => {
  it('is disabled without config or in demo mode', () => {
    expect(backendEnabled(readEnv({}))).toBe(false);
    expect(backendEnabled(readEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' }))).toBe(true);
    expect(
      backendEnabled(readEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k', VITE_DEMO_MODE: 'true' })),
    ).toBe(false);
    expect(backendEnabled(readEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co' }))).toBe(false);
  });
});
