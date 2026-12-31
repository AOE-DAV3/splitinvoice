import type { Invoice, Payee } from '../types';
import { getStatus } from './invoice';
import { amountDue } from './payment';
import { formatMoney } from './tax';
import { newPublicToken } from './token';

export function reminderText(inv: Invoice, payee: Payee, link?: string, now: Date = new Date()): string {
  const due = formatMoney(amountDue(inv, 'full'), inv.currency);
  const late = getStatus(inv, now) === 'overdue';
  const from = payee.name.trim();
  return [
    `Hi ${inv.clientName || 'there'},`,
    late
      ? `This is a reminder that invoice ${inv.id} for ${due} was due on ${inv.dueDate}.`
      : `A friendly reminder about invoice ${inv.id} for ${due}${inv.dueDate ? ` (due ${inv.dueDate})` : ''}.`,
    link ? `View and pay: ${link}` : '',
    from ? `Thanks, ${from}` : 'Thanks!',
  ]
    .filter(Boolean)
    .join('\n');
}

export const whatsappReminderLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function mailtoReminder(inv: Invoice, text: string, to = inv.clientEmail ?? ''): string {
  const subject = `Reminder: invoice ${inv.id}`;
  return `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

/**
 * Optional email sending scaffold (Resend). A no-op returning false unless VITE_RESEND_API_KEY is set.
 * WARNING: any VITE_ variable is shipped to the browser. Real sending must go through a serverless
 * function (e.g. a Supabase Edge Function) that holds the key; this exists only as a hook.
 */
export async function sendEmailReminder(
  to: string,
  subject: string,
  text: string,
  env: Record<string, string | undefined> = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {},
): Promise<boolean> {
  const key = (env.VITE_RESEND_API_KEY ?? '').trim();
  if (!key || !to) return false;
  const from = (env.VITE_REMINDER_FROM ?? '').trim();
  if (!from) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  return res.ok;
}

export const isOverdue = (inv: Invoice, now: Date = new Date()) => getStatus(inv, now) === 'overdue';

export type DashboardStats = {
  /** Minor units per currency, never mixed across currencies. */
  outstanding: Record<string, number>;
  overdue: Record<string, number>;
  paidThisMonth: Record<string, number>;
  overdueCount: number;
  recent: Invoice[];
};

const add = (m: Record<string, number>, cur: string, n: number) => (m[cur] = (m[cur] ?? 0) + n);

/** Outstanding = sent (incl. overdue) totals; paidThisMonth by paidAt month (createdAt for older invoices without paidAt). */
export function dashboardStats(invoices: Invoice[], now: Date = new Date(), recentCount = 5): DashboardStats {
  const out: DashboardStats = { outstanding: {}, overdue: {}, paidThisMonth: {}, overdueCount: 0, recent: [] };
  for (const inv of invoices) {
    const total = amountDue(inv, 'full');
    const st = getStatus(inv, now);
    if (st === 'sent' || st === 'overdue') add(out.outstanding, inv.currency, total);
    if (st === 'overdue') {
      add(out.overdue, inv.currency, total);
      out.overdueCount++;
    }
    if (st === 'paid') {
      const d = new Date(inv.paidAt || inv.createdAt);
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) add(out.paidThisMonth, inv.currency, total);
    }
  }
  out.recent = invoices
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, recentCount);
  return out;
}

/** Copy as a fresh draft: new id, token and date; due date cleared; recurrence kept. */
export function duplicateInvoice(inv: Invoice, now: Date = new Date()): Invoice {
  return {
    ...inv,
    lineItems: inv.lineItems.map((l) => ({ ...l })),
    id: now.getTime().toString(36).toUpperCase(),
    status: 'draft',
    createdAt: now.toISOString(),
    dueDate: '',
    publicToken: newPublicToken(),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Next occurrence of a YYYY-MM-DD date. Monthly clamps to the last day (Jan 31 -> Feb 28/29). null if not recurring. */
export function nextRecurringDate(dateStr: string, recurring: Invoice['recurring']): string | null {
  if (recurring === 'none') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  if (recurring === 'weekly') return ymd(new Date(y, mo, d + 7));
  const lastDay = new Date(y, mo + 2, 0).getDate();
  return ymd(new Date(y, mo + 1, Math.min(d, lastDay)));
}

/** Creates the next invoice in a recurring series as a draft, shifting the due date by one period. */
export function generateNextRecurring(inv: Invoice, now: Date = new Date()): Invoice | null {
  if (inv.recurring === 'none') return null;
  const base = duplicateInvoice(inv, now);
  const due = nextRecurringDate(inv.dueDate || ymd(new Date(inv.createdAt)), inv.recurring);
  return { ...base, dueDate: due ?? '' };
}
