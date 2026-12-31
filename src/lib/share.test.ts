import { describe, expect, it } from 'vitest';
import { clientLink, decodeInvoice, encodeInvoice } from './share';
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

describe('share links', () => {
  it('strips the logo but keeps the rest of the payee', () => {
    const payee = { ...emptyPayee, name: 'Me', logoDataUrl: 'data:image/png;base64,AAAA' };
    const enc = encodeInvoice({ invoice: newInvoice(), payee });
    expect(enc.length).toBeLessThan(2000);
    const out = decodeInvoice(enc);
    expect(out?.payee.logoDataUrl).toBe('');
    expect(out?.payee.name).toBe('Me');
  });
  it('uses the token route with a backend and the embedded link in demo mode', () => {
    const invoice = newInvoice();
    expect(clientLink({ invoice, payee: emptyPayee }, true)).toContain(`#/invoice/${invoice.publicToken}`);
    const demo = clientLink({ invoice, payee: emptyPayee }, false);
    expect(demo).toContain('#/view/');
    expect(decodeInvoice(demo.split('#/view/')[1])?.invoice.publicToken).toBe(invoice.publicToken);
  });
});
