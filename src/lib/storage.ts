import type { Invoice, Payee } from '../types';
import { normalizeInvoice } from './invoice';
import { FREE_LIMIT, isUnlocked } from './limits';

export { FREE_LIMIT };
export type { Payee };
const INVOICES_KEY = 'splitinvoice.invoices';
const USAGE_KEY = 'splitinvoice.usage';
const PAYEE_KEY = 'splitinvoice.payee';

export const emptyPayee: Payee = {
  name: '',
  upiId: '',
  bankName: '',
  accountName: '',
  accountNumber: '',
  routing: '',
  paystackLink: '',
  flutterwaveLink: '',
  stripeLink: '',
  paypalLink: '',
  wiseLink: '',
  logoDataUrl: '',
  plan: 'free',
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export const monthKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const loadInvoices = (): Invoice[] => read<Invoice[]>(INVOICES_KEY, []).map(normalizeInvoice);
export const loadPayee = (): Payee => ({ ...emptyPayee, ...read<Partial<Payee>>(PAYEE_KEY, {}) });
export const savePayee = (p: Payee) => write(PAYEE_KEY, p);

/** Invoices created this month. Stored as a counter so deleting does not reset it. */
export function monthlyCount(now: Date = new Date()): number {
  const u = read<{ month: string; count: number }>(USAGE_KEY, { month: '', count: 0 });
  return u.month === monthKey(now) ? u.count : 0;
}

export const canCreate = (now: Date = new Date()) => isUnlocked() || monthlyCount(now) < FREE_LIMIT;

/**
 * Saves an invoice. Creating a new one counts toward the monthly free limit;
 * returns false (and saves nothing) when the limit is reached.
 */
export function saveInvoice(inv: Invoice, now: Date = new Date()): boolean {
  const all = loadInvoices();
  const idx = all.findIndex((i) => i.id === inv.id);
  if (idx >= 0) {
    all[idx] = inv;
  } else {
    if (!canCreate(now)) return false;
    all.unshift(inv);
    write(USAGE_KEY, { month: monthKey(now), count: monthlyCount(now) + 1 });
  }
  write(INVOICES_KEY, all);
  return true;
}

export function deleteInvoice(id: string): void {
  write(
    INVOICES_KEY,
    loadInvoices().filter((i) => i.id !== id),
  );
}
