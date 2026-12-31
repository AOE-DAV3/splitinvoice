import { describe, expect, it } from 'vitest';
import { markInvoicePaid, normalizeInvoice, sampleInvoice } from './invoice';
import { checkLogoFile, MAX_LOGO_BYTES } from './logo';
import { buildInvoicePdf, pdfSafe } from './pdf';
import { dashboardStats } from './reminders';
import { emptyPayee } from './storage';
import { computeSplit, formatMoneyMap } from './tax';
import { LocalBackend } from './backend';
import { saveInvoice } from './storage';

describe('paidAt', () => {
  it('is stamped once and used for paidThisMonth', () => {
    const base = { ...sampleInvoice(new Date(2025, 0, 5)), status: 'sent' as const };
    const paid = markInvoicePaid(base, new Date(2025, 5, 10));
    expect(paid.status).toBe('paid');
    expect(markInvoicePaid(paid, new Date(2026, 0, 1)).paidAt).toBe(paid.paidAt);
    const s = dashboardStats([{ ...paid, createdAt: '2025-01-05T00:00:00' }], new Date(2025, 5, 15));
    expect(Object.keys(s.paidThisMonth)).toEqual(['USD']);
    expect(dashboardStats([{ ...paid, createdAt: '2025-01-05T00:00:00' }], new Date(2025, 6, 15)).paidThisMonth).toEqual({});
  });
  it('survives normalize and drops bad values', () => {
    expect(normalizeInvoice({ ...sampleInvoice(), paidAt: '2025-06-10T00:00:00Z' }).paidAt).toBe('2025-06-10T00:00:00Z');
    expect('paidAt' in normalizeInvoice({ ...sampleInvoice(), paidAt: 5 as never })).toBe(false);
  });
  it('local backend markPaid sets paidAt', async () => {
    localStorage.clear();
    const inv = { ...sampleInvoice(), status: 'sent' as const };
    saveInvoice(inv);
    const b = new LocalBackend();
    expect(await b.markPaid(inv.publicToken)).toBe(true);
    const got = await b.getInvoiceByToken(inv.publicToken);
    expect(got?.invoice.status).toBe('paid');
    expect(got?.invoice.paidAt).toBeTruthy();
  });
});

describe('sample invoice', () => {
  it('has a deposit split and due date', () => {
    const s = sampleInvoice(new Date(2025, 0, 20));
    expect(s.dueDate).toBe('2025-02-03');
    const sp = computeSplit(s.lineItems, s.taxRate, s.depositPercent);
    expect(sp.deposit + sp.balanceDue).toBe(sp.total);
    expect(sp.deposit).toBeGreaterThan(0);
  });
});

describe('formatMoneyMap', () => {
  it('formats and handles empty', () => {
    expect(formatMoneyMap({})).toBe('-');
    expect(formatMoneyMap({ USD: 12345 })).toBe('$123.45');
  });
});

describe('logo checks', () => {
  it('limits type and size', () => {
    expect(checkLogoFile('image/png', 1000).ok).toBe(true);
    expect(checkLogoFile('image/gif', 1000).ok).toBe(false);
    expect(checkLogoFile('image/jpeg', MAX_LOGO_BYTES + 1).ok).toBe(false);
  });
});

describe('pdf', () => {
  it('replaces glyphs the built-in fonts lack', () => {
    expect(pdfSafe('₦500 ₹10 日本 Zoë')).toBe('NGN 500 Rs. 10 ?? Zoë');
  });
  it('builds a pdf for NGN with a payee and no logo', () => {
    const inv = { ...sampleInvoice(), currency: 'NGN' };
    const doc = buildInvoicePdf(inv, { ...emptyPayee, name: 'Ada', paystackLink: 'https://paystack.com/pay/x', logoDataUrl: 'data:image/png;base64,bad' });
    expect(doc.getNumberOfPages()).toBeGreaterThan(0);
  });
});
