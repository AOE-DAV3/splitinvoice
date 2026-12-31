import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { newInvoice } from './lib/invoice';
import { saveInvoice } from './lib/storage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let el: HTMLDivElement;
beforeEach(() => {
  localStorage.clear();
  el = document.createElement('div');
  document.body.appendChild(el);
});
afterEach(() => el.remove());

async function render(hash: string) {
  location.hash = hash;
  await act(async () => {
    createRoot(el).render(<App />);
  });
  await act(async () => {});
}

describe('app routes in demo mode', () => {
  it('shows demo banner, dashboard cards and usage on home', async () => {
    await render('#/');
    expect(el.textContent).toContain('Demo mode: data stays in this browser');
    expect(el.textContent).toContain('Total Outstanding');
    expect(el.textContent).toContain('Paid This Month');
    expect(el.textContent).toContain('0/3 free invoices used this month');
  });
  it('renders settings with all payee fields', async () => {
    await render('#/settings');
    for (const t of ['Paystack payment link', 'Flutterwave payment link', 'Stripe payment link', 'PayPal.me link', 'Wise payment link', 'UPI ID', 'Bank name']) {
      expect(el.textContent).toContain(t);
    }
  });
  it('portal route shows a local invoice and an error for a bad token', async () => {
    const inv = { ...newInvoice(), clientName: 'Zed', status: 'sent' as const };
    saveInvoice(inv);
    await render(`#/invoice/${inv.publicToken}`);
    expect(el.textContent).toContain('Zed');
    expect(el.textContent).toContain('Mark as Paid / Notify Freelancer');
    el.remove();
    el = document.createElement('div');
    document.body.appendChild(el);
    await render('#/invoice/nope');
    expect(el.textContent).toContain('invalid');
  });
});
