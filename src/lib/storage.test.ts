import { beforeEach, describe, expect, it } from 'vitest';
import { canCreate, loadInvoices, monthlyCount, saveInvoice } from './storage';
import { newInvoice } from './invoice';
import { upiLink } from './payment';
import { emptyPayee } from './storage';

beforeEach(() => localStorage.clear());

describe('free tier limit', () => {
  it('blocks the 4th invoice in a month and resets next month', () => {
    const now = new Date(2025, 0, 15);
    for (let i = 0; i < 3; i++) {
      expect(saveInvoice({ ...newInvoice(), id: `A${i}` }, now)).toBe(true);
    }
    expect(canCreate(now)).toBe(false);
    expect(saveInvoice({ ...newInvoice(), id: 'A3' }, now)).toBe(false);
    expect(loadInvoices()).toHaveLength(3);
    expect(monthlyCount(new Date(2025, 1, 1))).toBe(0);
    expect(canCreate(new Date(2025, 1, 1))).toBe(true);
  });

  it('allows editing an existing invoice at the limit', () => {
    const now = new Date(2025, 0, 15);
    const inv = { ...newInvoice(), id: 'X' };
    saveInvoice(inv, now);
    saveInvoice({ ...newInvoice(), id: 'Y' }, now);
    saveInvoice({ ...newInvoice(), id: 'Z' }, now);
    expect(saveInvoice({ ...inv, clientName: 'Acme' }, now)).toBe(true);
  });
});

describe('upiLink', () => {
  it('builds a upi://pay link', () => {
    const inv = {
      ...newInvoice(),
      id: 'I1',
      lineItems: [{ description: 'x', quantity: 1, unitPrice: 100 }],
    };
    const link = upiLink(inv, { ...emptyPayee, name: 'Jane D', upiId: 'jane@upi' });
    expect(link).toBe('upi://pay?pa=jane%40upi&pn=Jane%20D&am=100.00&cu=INR&tn=Invoice%20I1');
  });
  it('returns null without a UPI id', () => {
    expect(upiLink(newInvoice(), emptyPayee)).toBeNull();
  });
});
