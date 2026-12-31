import { describe, expect, it } from 'vitest';
import { decodeInvoice, encodeInvoice } from './share';
import { newInvoice } from './invoice';
import { emptyPayee } from './storage';

describe('share encoding', () => {
  it('round-trips unicode invoices', () => {
    const invoice = { ...newInvoice(), clientName: 'Zoë ₹ 日本' };
    const out = decodeInvoice(encodeInvoice({ invoice, payee: { ...emptyPayee, name: 'Me' } }));
    expect(out?.invoice).toEqual(invoice);
    expect(out?.payee.name).toBe('Me');
  });
  it('encodes URL-safely', () => {
    expect(encodeInvoice({ invoice: newInvoice(), payee: emptyPayee })).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it('rejects invalid data', () => {
    expect(decodeInvoice('not-valid!!')).toBeNull();
    expect(decodeInvoice(encodeInvoice({ invoice: { id: 1 } } as never))).toBeNull();
  });
});
