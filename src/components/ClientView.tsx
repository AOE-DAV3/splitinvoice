import { useEffect, useState } from 'react';
import InvoicePreview from './InvoicePreview';
import PaymentInstructions from './PaymentInstructions';
import { getBackend, type PublicInvoice } from '../lib/backend';
import { downloadInvoicePdf } from '../lib/pdf';
import { amountDue } from '../lib/payment';
import { decodeInvoice } from '../lib/share';
import { formatMoney } from '../lib/tax';
import { whatsappReminderLink } from '../lib/reminders';

type Props = { token?: string | null; encoded?: string };

/** Message the client sends to the freelancer after paying. */
export function paidConfirmationText(data: PublicInvoice): string {
  const { invoice, payee } = data;
  const amt = formatMoney(amountDue(invoice, 'full'), invoice.currency);
  return `Hi ${payee.name || 'there'}, I have paid invoice ${invoice.id} (${amt}). Please confirm when you receive it.`;
}

export default function ClientView({ token, encoded }: Props) {
  const [data, setData] = useState<PublicInvoice | null | undefined>(undefined);
  const [paid, setPaid] = useState(false);
  const [notified, setNotified] = useState(false);
  const [payError, setPayError] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      if (encoded !== undefined) {
        // Legacy / demo cross-device link: the invoice is embedded in the URL.
        const d = decodeInvoice(encoded);
        if (live) setData(d);
        return;
      }
      const d = token ? await getBackend().getInvoiceByToken(token) : null;
      if (live) setData(d);
    })();
    return () => {
      live = false;
    };
  }, [token, encoded]);

  if (data === undefined) return <main><p className="muted">Loading invoice...</p></main>;
  if (!data) {
    return (
      <main>
        <h1>SplitInvoice</h1>
        <div className="notice" role="alert">
          This invoice link is invalid. It may be damaged, or the invoice has not been sent yet. Please ask the sender to check the link.
        </div>
      </main>
    );
  }

  const { invoice, payee } = data;
  const isPaid = invoice.status === 'paid' || paid;
  const text = paidConfirmationText(data);

  const markPaid = async () => {
    // Persists when the invoice lives in this backend. A link opened on another device in demo mode
    // cannot update the owner's browser, so the confirmation message below is how the owner finds out.
    setPayError('');
    let ok = false;
    try {
      ok = await getBackend().markPaid(invoice.publicToken);
    } catch {
      setPayError('Could not reach the server. Please try again.');
      return;
    }
    // Embedded (demo cross-device) links cannot update the owner's browser, so the message is the notice.
    if (!ok && encoded === undefined) {
      setPayError('Could not mark this invoice as paid. It may already be paid or no longer available. Refresh the page to see its current status.');
      return;
    }
    setPaid(true);
    setNotified(true);
  };

  return (
    <main className="portal">
      <h1>
        {payee.logoDataUrl && <img className="logo" src={payee.logoDataUrl} alt="" />}
        Invoice from {payee.name || 'your freelancer'}
      </h1>
      <section>
        <InvoicePreview invoice={isPaid ? { ...invoice, status: 'paid' } : invoice} />
        <button type="button" onClick={() => downloadInvoicePdf(invoice, payee)}>Download PDF</button>
      </section>
      {!isPaid && <PaymentInstructions invoice={invoice} payee={payee} />}
      {isPaid && !notified && <div className="notice">This invoice is marked as paid. Thank you!</div>}
      {!isPaid && (
        <section>
          <button type="button" className="primary" onClick={markPaid}>Mark as Paid / Notify Freelancer</button>
          {payError && <div className="notice" role="alert">{payError}</div>}
        </section>
      )}
      {notified && (
        <div className="notice" role="status">
          <p>Marked as paid. Let {payee.name || 'the freelancer'} know:</p>
          <pre>{text}</pre>
          <a className="btn" href={whatsappReminderLink(text)} target="_blank" rel="noopener noreferrer">Send via WhatsApp</a>
          <a className="btn" href={`mailto:?subject=${encodeURIComponent(`Payment for invoice ${invoice.id}`)}&body=${encodeURIComponent(text)}`}>
            Send via email
          </a>
        </div>
      )}
    </main>
  );
}
