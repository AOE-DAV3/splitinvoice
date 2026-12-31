import type { Invoice, InvoiceStatus, Recurring } from '../types';
import { newPublicToken } from './token';

export function newInvoice(): Invoice {
  return {
    id: Date.now().toString(36).toUpperCase(),
    clientName: '',
    lineItems: [{ description: '', quantity: 1, unitPrice: 0 }],
    taxRate: 0,
    currency: 'INR',
    status: 'draft',
    createdAt: new Date().toISOString(),
    dueDate: '',
    depositPercent: 0,
    publicToken: newPublicToken(),
    notes: '',
    recurring: 'none',
  };
}

const RECURRING: Recurring[] = ['none', 'weekly', 'monthly'];

/** Fills defaults so invoices stored or shared by older versions stay loadable. */
export function normalizeInvoice(raw: Invoice): Invoice {
  const r = raw as Partial<Invoice> & Invoice;
  const dep = typeof r.depositPercent === 'number' && Number.isFinite(r.depositPercent) ? r.depositPercent : 0;
  const { paidAt, ...rest } = r;
  return {
    ...rest,
    ...(typeof paidAt === 'string' && paidAt ? { paidAt } : {}),
    dueDate: typeof r.dueDate === 'string' ? r.dueDate : '',
    depositPercent: Math.min(100, Math.max(0, dep)),
    publicToken: typeof r.publicToken === 'string' ? r.publicToken : '',
    notes: typeof r.notes === 'string' ? r.notes : '',
    recurring: RECURRING.includes(r.recurring) ? r.recurring : 'none',
  };
}

/** Parses an ISO date or datetime to the end of that day in local time (for due dates). */
function endOfDay(dateStr: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return NaN;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999).getTime();
}

/** Display status: a sent invoice past its due date is "overdue" (never stored). */
export function getStatus(inv: Invoice, now: Date = new Date()): InvoiceStatus {
  if (inv.status === 'sent' && inv.dueDate) {
    const due = endOfDay(inv.dueDate);
    if (!Number.isNaN(due) && now.getTime() > due) return 'overdue';
  }
  return inv.status;
}

/** Returns the invoice as paid, stamping paidAt (kept if already set). */
export function markInvoicePaid(inv: Invoice, now: Date = new Date()): Invoice {
  return { ...inv, status: 'paid', paidAt: inv.paidAt || now.toISOString() };
}

/** A filled-in example invoice for trying the app (not saved until the user saves it). */
export function sampleInvoice(now: Date = new Date()): Invoice {
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    ...newInvoice(),
    clientName: 'Acme Studio',
    currency: 'USD',
    taxRate: 7.5,
    depositPercent: 50,
    dueDate: `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`,
    notes: 'Thank you for your business. 50% deposit due up front, balance on delivery.',
    createdAt: now.toISOString(),
    lineItems: [
      { description: 'Brand identity design', quantity: 1, unitPrice: 1200 },
      { description: 'Landing page build (hours)', quantity: 10, unitPrice: 60 },
    ],
  };
}
