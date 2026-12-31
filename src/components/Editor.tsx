import { useCallback, useEffect, useState } from 'react';
import Dashboard from './Dashboard';
import InvoiceForm from './InvoiceForm';
import InvoicePreview from './InvoicePreview';
import Paywall from './Paywall';
import { getBackend, type Usage } from '../lib/backend';
import { markInvoicePaid, newInvoice, sampleInvoice } from '../lib/invoice';
import { downloadInvoicePdf } from '../lib/pdf';
import { duplicateInvoice, generateNextRecurring } from '../lib/reminders';
import { clientLink } from '../lib/share';
import { emptyPayee } from '../lib/storage';
import type { Invoice, Payee } from '../types';

type Props = { usage: Usage | null; onUsageChange: () => void };

export default function Editor({ usage, onUsageChange }: Props) {
  const backend = getBackend();
  const backendOn = backend.kind === 'supabase';
  const [invoice, setInvoice] = useState(newInvoice);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payee, setPayee] = useState<Payee>(emptyPayee);
  const [paywall, setPaywall] = useState(false);
  const [msg, setMsg] = useState('');

  const refresh = useCallback(async () => {
    try {
      setInvoices(await backend.listInvoices());
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not load invoices.');
    }
    onUsageChange();
  }, [backend, onUsageChange]);

  useEffect(() => {
    void refresh();
    backend.loadProfile().then(setPayee).catch((e) => setMsg(e instanceof Error ? e.message : 'Could not load profile.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const atLimit = !!usage && !usage.unlocked && usage.count >= usage.limit;

  const save = async (inv = invoice): Promise<boolean> => {
    const r = await backend.saveInvoice(inv);
    if (!r.ok) {
      if (r.reason === 'limit') setPaywall(true);
      else setMsg(r.message ?? 'Could not save the invoice.');
      return false;
    }
    setMsg('');
    await refresh();
    return true;
  };

  const markSent = async () => {
    const sent = { ...invoice, status: 'sent' as const };
    if (await save(sent)) setInvoice(sent);
  };

  const markPaid = async (inv: Invoice) => {
    const paid = markInvoicePaid(inv);
    if (await save(paid) && inv.id === invoice.id) setInvoice(paid);
  };

  const duplicate = async (inv: Invoice) => {
    const copy = duplicateInvoice(inv);
    if (await save(copy)) setInvoice(copy);
  };

  const toggleRecurring = async (inv: Invoice) => {
    const next = { ...inv, recurring: inv.recurring === 'none' ? ('monthly' as const) : ('none' as const) };
    if (await save(next) && inv.id === invoice.id) setInvoice(next);
  };

  const makeNextRecurring = async () => {
    const next = generateNextRecurring(invoice);
    if (next && (await save(next))) setInvoice(next);
  };

  const remove = async (inv: Invoice) => {
    await backend.deleteInvoice(inv.id);
    await refresh();
  };

  const startNew = (inv: Invoice = newInvoice()) => {
    if (atLimit && !invoices.some((i) => i.id === inv.id)) {
      setPaywall(true);
      return;
    }
    setInvoice(inv);
    setMsg('');
  };

  const link = () => clientLink({ invoice, payee }, backendOn);

  const copyLink = async () => {
    if (backendOn && !(await save())) return;
    try {
      await navigator.clipboard.writeText(link());
      setMsg('Link copied');
    } catch {
      window.prompt('Copy this link', link());
    }
  };

  const whatsapp = async () => {
    if (backendOn && !(await save())) return;
    const text = `Hi ${invoice.clientName || 'there'}, here is invoice ${invoice.id}: ${link()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <>
      {msg && <div className="notice" role="status">{msg}</div>}
      <Dashboard
        invoices={invoices}
        payee={payee}
        backendOn={backendOn}
        actions={{ open: (i) => startNew(i), remove, duplicate, toggleRecurring, markPaid }}
      />
      <div className="grid">
        <section>
          <h2>Invoice</h2>
          <InvoiceForm invoice={invoice} onChange={setInvoice} />
        </section>
        <section>
          <InvoicePreview invoice={invoice} />
          <div className="actions">
            <button type="button" onClick={() => downloadInvoicePdf(invoice, payee)}>Download PDF</button>
            <button type="button" onClick={() => save()}>Save</button>
            <button type="button" onClick={markSent} disabled={invoice.status !== 'draft'}>Mark as sent</button>
            {invoice.status !== 'paid' && invoices.some((i) => i.id === invoice.id) && (
              <button type="button" onClick={() => markPaid(invoice)}>Mark paid</button>
            )}
            {invoice.recurring !== 'none' && <button type="button" onClick={makeNextRecurring}>Create next recurring</button>}
            <button type="button" onClick={() => startNew()}>New invoice</button>
            <button type="button" onClick={() => startNew(sampleInvoice())}>Try a sample invoice</button>
          </div>
          {invoice.status !== 'draft' && (
            <div className="actions">
              <button type="button" className="primary" onClick={copyLink}>Copy client link</button>
              <button type="button" onClick={whatsapp}>Share on WhatsApp</button>
              <p className="muted">
                {backendOn
                  ? 'Your client opens a secure page to view and pay this invoice.'
                  : 'The link contains the invoice and your payment details, so it works on any device.'}
              </p>
            </div>
          )}
          <p className="muted">
            Payment details come from <a href="#/settings">Settings</a>.
          </p>
        </section>
      </div>
      {paywall && (
        <Paywall
          backendOn={backendOn}
          onClose={() => setPaywall(false)}
          onUnlocked={() => {
            setPaywall(false);
            onUsageChange();
          }}
        />
      )}
    </>
  );
}
