import type { Invoice } from '../types';
import type { Payee } from './storage';
import { computeTotals } from './tax';

/** UPI deep link for INR invoices. Returns null when no UPI id is set. */
export function upiLink(inv: Invoice, payee: Payee): string | null {
  if (!payee.upiId.trim()) return null;
  const total = computeTotals(inv.lineItems, inv.taxRate).total;
  const q = [
    ['pa', payee.upiId.trim()],
    ['pn', payee.name.trim()],
    ['am', (total / 100).toFixed(2)],
    ['cu', 'INR'],
    ['tn', `Invoice ${inv.id}`],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `upi://pay?${q}`;
}

export function bankDetails(payee: Payee): [string, string][] {
  const rows: [string, string][] = [
    ['Bank', payee.bankName],
    ['Account name', payee.accountName || payee.name],
    ['Account number', payee.accountNumber],
    ['IFSC / SWIFT / Routing', payee.routing],
  ];
  return rows.filter(([, v]) => v.trim() !== '');
}
