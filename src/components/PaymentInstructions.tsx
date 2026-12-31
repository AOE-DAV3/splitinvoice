import { useEffect, useState } from 'react';
import type { Invoice, Payee } from '../types';
import { amountDue, defaultStage, paymentMethods, qrDataUrl, transferDetailsText, type PayStage } from '../lib/payment';
import { formatMoney } from '../lib/tax';

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copy this', text);
    return false;
  }
}

function Qr({ payload }: { payload: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    qrDataUrl(payload).then((s) => live && setSrc(s)).catch(() => live && setSrc(''));
    return () => {
      live = false;
    };
  }, [payload]);
  return src ? <img className="qr" src={src} alt="QR code to pay" width={160} height={160} /> : null;
}

export default function PaymentInstructions({ invoice, payee }: { invoice: Invoice; payee: Payee }) {
  const hasSplit = invoice.depositPercent > 0 && invoice.depositPercent < 100;
  const [stage, setStage] = useState<PayStage>(defaultStage(invoice));
  const [copied, setCopied] = useState('');
  const amount = amountDue(invoice, stage);
  const methods = paymentMethods(invoice, payee, amount);
  const flash = async (key: string, text: string) => {
    if (await copy(text)) {
      setCopied(key);
      setTimeout(() => setCopied(''), 1500);
    }
  };

  return (
    <div className="notice">
      <h3>Payment instructions</h3>
      {hasSplit && (
        <label>
          Pay
          <select value={stage} onChange={(e) => setStage(e.target.value as PayStage)}>
            <option value="deposit">Deposit ({invoice.depositPercent}%)</option>
            <option value="balance">Balance</option>
            <option value="full">Full amount</option>
          </select>
        </label>
      )}
      <p>
        Amount to pay: <strong>{formatMoney(amount, invoice.currency)}</strong>
      </p>
      {methods.length === 0 && <p className="muted">The sender has not added payment details yet.</p>}
      {methods.map((m) => (
        <div className="method" key={m.id}>
          <h4>{m.label}</h4>
          {m.url && (
            <>
              <a className="btn" href={m.url} target={m.url.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">
                Open {m.label}
              </a>
              <button type="button" onClick={() => flash(m.id, m.url!)}>{copied === m.id ? 'Copied' : 'Copy link'}</button>
            </>
          )}
          {m.qrPayload && <Qr payload={m.qrPayload} />}
          {m.details && (
            <>
              <dl>
                {m.details.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <button type="button" onClick={() => flash(m.id, transferDetailsText(invoice, payee, amount))}>
                {copied === m.id ? 'Copied' : 'Copy transfer details'}
              </button>
            </>
          )}
          <p className="muted">Reference: {m.reference}</p>
        </div>
      ))}
    </div>
  );
}
