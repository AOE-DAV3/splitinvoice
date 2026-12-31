import { useState } from 'react';
import type { Invoice, Payee } from '../types';
import { getStatus } from '../lib/invoice';
import { clientLink } from '../lib/share';
import { dashboardStats, mailtoReminder, reminderText, whatsappReminderLink } from '../lib/reminders';
import { amountDue } from '../lib/payment';
import { formatMoney, formatMoneyMap } from '../lib/tax';

export type RowActions = {
  open: (inv: Invoice) => void;
  remove: (inv: Invoice) => void;
  duplicate: (inv: Invoice) => void;
  toggleRecurring: (inv: Invoice) => void;
  markPaid: (inv: Invoice) => void;
};

type Props = { invoices: Invoice[]; payee: Payee; backendOn: boolean; actions: RowActions };

export default function Dashboard({ invoices, payee, backendOn, actions }: Props) {
  const [showAll, setShowAll] = useState(false);
  const stats = dashboardStats(invoices, new Date(), showAll ? Math.max(invoices.length, 1) : 5);
  const cards: [string, string, string?][] = [
    ['Total Outstanding', formatMoneyMap(stats.outstanding)],
    ['Overdue Amount', formatMoneyMap(stats.overdue), stats.overdueCount ? 'danger' : undefined],
    ['Paid This Month', formatMoneyMap(stats.paidThisMonth)],
  ];

  return (
    <section>
      <h2>Dashboard</h2>
      <div className="cards">
        {cards.map(([label, value, cls]) => (
          <div className={`card ${cls ?? ''}`} key={label}>
            <div className="muted">{label}</div>
            <div className="big">{value}</div>
          </div>
        ))}
      </div>
      <h3>Recent invoices</h3>
      {stats.recent.length === 0 && <p className="muted">No saved invoices yet.</p>}
      <ul className="invoice-list">
        {stats.recent.map((inv) => {
          const status = getStatus(inv);
          const text = reminderText(inv, payee, clientLink({ invoice: inv, payee }, backendOn));
          const canRemind = status === 'sent' || status === 'overdue';
          return (
            <li key={inv.id}>
              <div className="summary">
                <strong>{inv.id}</strong> · {inv.clientName || '-'} · {formatMoney(amountDue(inv, 'full'), inv.currency)}{' '}
                <span className={`badge ${status}`}>{status}</span>
                {inv.recurring !== 'none' && <span className="badge recurring">repeats {inv.recurring}</span>}
              </div>
              <div className="actions">
                <button type="button" onClick={() => actions.open(inv)}>Open</button>
                {canRemind && (
                  <>
                    <a className="btn" href={whatsappReminderLink(text)} target="_blank" rel="noopener noreferrer">Remind (WhatsApp)</a>
                    <a className="btn" href={mailtoReminder(inv, text)}>Remind (email)</a>
                  </>
                )}
                {status !== 'paid' && <button type="button" onClick={() => actions.markPaid(inv)}>Mark paid</button>}
                <button type="button" onClick={() => actions.duplicate(inv)}>Duplicate</button>
                <button type="button" onClick={() => actions.toggleRecurring(inv)}>
                  {inv.recurring === 'none' ? 'Mark recurring' : 'Stop recurring'}
                </button>
                <button type="button" onClick={() => actions.remove(inv)}>Delete</button>
              </div>
            </li>
          );
        })}
      </ul>
      {invoices.length > 5 && (
        <button type="button" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show recent only' : `Show all (${invoices.length})`}</button>
      )}
    </section>
  );
}
