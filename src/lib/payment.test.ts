import { describe, expect, it } from 'vitest';
import { newInvoice } from './invoice';
import { amountDue, paymentMethods, regionForCurrency, transferDetailsText, upiLink, qrDataUrl } from './payment';
import { emptyPayee } from './storage';

const inv = (currency: string, extra = {}) => ({
  ...newInvoice(),
  id: 'INV1',
  currency,
  lineItems: [{ description: 'Work', quantity: 1, unitPrice: 1000 }],
  ...extra,
});
const payee = {
  ...emptyPayee,
  name: 'Ada',
  upiId: 'ada@upi',
  bankName: 'GTB',
  accountNumber: '0123',
  paystackLink: 'https://paystack.com/pay/ada',
  flutterwaveLink: 'https://flutterwave.com/pay/ada',
  stripeLink: 'https://buy.stripe.com/x',
  paypalLink: 'https://paypal.me/ada',
  wiseLink: 'javascript:alert(1)',
};

describe('payment methods', () => {
  it('detects regions', () => {
    expect(regionForCurrency('ngn')).toBe('africa');
    expect(regionForCurrency('INR')).toBe('india');
    expect(regionForCurrency('USD')).toBe('international');
  });
  it('NGN: paystack, flutterwave, bank first', () => {
    const ids = paymentMethods(inv('NGN'), payee).map((m) => m.id);
    expect(ids.slice(0, 3)).toEqual(['paystack', 'flutterwave', 'bank']);
    expect(ids).not.toContain('upi');
  });
  it('INR: UPI first with deposit amount and QR payload', () => {
    const i = inv('INR', { depositPercent: 25 });
    const [first] = paymentMethods(i, payee);
    expect(first.id).toBe('upi');
    expect(first.url).toContain('am=250.00');
    expect(first.qrPayload).toBe(first.url);
    expect(amountDue(i, 'balance')).toBe(75000);
    expect(upiLink(i, payee, 75000)).toContain('am=750.00');
  });
  it('USD: stripe, paypal; rejects non-http links', () => {
    const ids = paymentMethods(inv('USD'), payee).map((m) => m.id);
    expect(ids.slice(0, 3)).toEqual(['stripe', 'paypal', 'bank']);
    expect(ids).not.toContain('wise');
    expect(ids).not.toContain('upi');
  });
  it('returns nothing for an empty payee', () => {
    expect(paymentMethods(inv('USD'), emptyPayee)).toEqual([]);
  });
  it('builds copyable transfer text', () => {
    const t = transferDetailsText(inv('USD', { dueDate: '2025-05-01' }), payee);
    expect(t).toContain('Amount: $1,000.00');
    expect(t).toContain('Account number: 0123');
    expect(t).toContain('Due: 2025-05-01');
  });
  it('creates a QR data URL', async () => {
    expect(await qrDataUrl('https://example.com')).toMatch(/^data:image\/png;base64,/);
  });
});
