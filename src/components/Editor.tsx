import { useState } from 'react';
import InvoiceForm from './InvoiceForm';
import InvoicePreview from './InvoicePreview';
import PayeeSettings from './PayeeSettings';
import PaymentInstructions from './PaymentInstructions';
import { newInvoice } from '../lib/invoice';
import { downloadInvoicePdf } from '../lib/pdf';
import {
  FREE_LIMIT,
  deleteInvoice,
  loadInvoices,
  loadPayee,
  monthlyCount,
  saveInvoice,
  savePayee,
  type Payee,
} from '../lib/storage';
import { shareUrl } from '../lib/share';
import { computeTotals, formatMoney } from '../lib/tax';

export default function Editor() {
  const [invoice, setInvoice] = useState(newInvoice);
  const [invoices, setInvoices] = useState(loadInvoices);
  const [payee, setPayee] = useState<Payee>(loadPayee);
  const [limitHit, setLimitHit] = useState(false);
  const [copied, setCopied] = useState(false);
  const [count, setCount] = useState(() => monthlyCount());

  const refresh = () => {
    setInvoices(loadInvoices());
    setCount(monthlyCount());
  };

  const save = (inv = invoice): boolean => {
    const ok = saveInvoice(inv);
    setLimitHit(!ok);
    refresh();
    return ok;
  };

  const markSent = () => {
    const sent = { ...invoice, status: 'sent' as const };
    if (save(sent)) setInvoice(sent);
  };

  const open = (inv: typeof invoice) => {
    setInvoice(inv);
    setLimitHit(false);
  };

  const remove = (id: string) => {
    deleteInvoice(id);
    refresh();
  };

  const updatePayee = (p: Payee) => {
    setPayee(p);
    savePayee(p);
  };

  const copyLink = async () => {
    const url = shareUrl({ invoice, payee });
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  const atLimit = count >= FREE_LIMIT;

  return (
    <main>
      <h1>SplitInvoice</h1>
      <p className="muted">
        Free plan: {count}/{FREE_LIMIT} invoices created this month.
      </p>
      {limitHit && (
        <div className="notice" role="alert">
          You have reached the free limit of {FREE_LIMIT} invoices per month. Upgrade to create more.
        </div>
      )}
      <div className="grid">
        <section>
          <InvoiceForm invoice={invoice} onChange={setInvoice} />
          <PayeeSettings payee={payee} onChange={updatePayee} />
        </section>
        <section>
          <InvoicePreview invoice={invoice} />
          <button type="button" onClick={() => downloadInvoicePdf(invoice)}>
            Download PDF
          </button>
          <button type="button" onClick={() => save()}>
            Save
          </button>
          <button type="button" onClick={() => {
              setCopied(false);
              markSent();
            }} disabled={invoice.status !== 'draft'}>
            Mark as sent
          </button>
          <button
            type="button"
            onClick={() => {
              open(newInvoice());
              if (atLimit) setLimitHit(true);
            }}
          >
            New invoice
          </button>
          {invoice.status !== 'draft' && (
            <>
              <PaymentInstructions invoice={invoice} payee={payee} />
              <button type="button" onClick={copyLink}>
                Copy shareable link
              </button>
              {copied && <span className="muted">Link copied</span>}
              <p className="muted">The link contains the invoice and your payment details.</p>
            </>
          )}
          <div className="notice">
            <strong>Payment reminders</strong> (Paid plan): automatic reminders for unpaid invoices.{' '}
            <button type="button" disabled title="Available on the paid plan">
              Upgrade to enable
            </button>
          </div>
        </section>
      </div>
      <section>
        <h2>Saved invoices</h2>
        {invoices.length === 0 && <p className="muted">No saved invoices yet.</p>}
        <ul>
          {invoices.map((inv) => (
            <li key={inv.id}>
              {inv.id} · {inv.clientName || '-'} ·{' '}
              {formatMoney(computeTotals(inv.lineItems, inv.taxRate).total, inv.currency)} · {inv.status}{' '}
              <button type="button" onClick={() => open(inv)}>
                Open
              </button>
              <button type="button" onClick={() => remove(inv.id)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
