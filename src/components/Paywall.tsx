import { useState } from 'react';
import { readEnv } from '../lib/env';
import { FREE_LIMIT } from '../lib/limits';
import { getBackend } from '../lib/backend';

type Props = { backendOn: boolean; onClose: () => void; onUnlocked: () => void };

export default function Paywall({ backendOn, onClose, onUnlocked }: Props) {
  const env = readEnv();
  const [paid, setPaid] = useState(false);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const links = [
    ['Pay with Paystack', env.paystackPaymentLink],
    ['Pay with card (Stripe)', env.stripePaymentLink],
  ].filter(([, u]) => /^https?:\/\//i.test(u));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="paywall-title">
      <div className="modal">
        <h2 id="paywall-title">Free limit reached</h2>
        <p>The free plan includes {FREE_LIMIT} invoices per month. Upgrade to Pro for unlimited invoices.</p>
        {links.length ? (
          links.map(([label, url]) => (
            <a key={label} className="btn" href={url} target="_blank" rel="noopener noreferrer">{label}</a>
          ))
        ) : (
          <p className="muted">Online payment is not configured for this deployment.</p>
        )}
        {!paid ? (
          <button type="button" onClick={() => setPaid(true)}>I have paid</button>
        ) : (
          <form onSubmit={async (e) => {
            e.preventDefault();
            let ok = false;
            try {
              ok = await getBackend().redeemLicense(code);
            } catch {
              ok = false;
            }
            if (ok) onUnlocked();
            else setErr('That license code is not valid, or it could not be applied. Try again or contact the seller.');
          }}>
            {backendOn && (
              <p className="muted">
                Paid already? Enter the license code you received. Codes are an honor-system unlock and not secure; automatic
                upgrades after payment are not available yet.
              </p>
            )}
            <label>
              License code
              <input value={code} placeholder="SI-XXXX-XXXX-XXXX" onChange={(e) => { setCode(e.target.value); setErr(''); }} />
            </label>
            <button type="submit">Unlock</button>
            {err && <div className="notice" role="alert">{err}</div>}
          </form>
        )}
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
