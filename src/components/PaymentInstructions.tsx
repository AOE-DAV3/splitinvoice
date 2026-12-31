import type { Invoice } from '../types';
import { bankDetails, upiLink } from '../lib/payment';
import type { Payee } from '../lib/storage';

export default function PaymentInstructions({ invoice, payee }: { invoice: Invoice; payee: Payee }) {
  const isInr = invoice.currency === 'INR';
  const link = isInr ? upiLink(invoice, payee) : null;
  const rows = bankDetails(payee);
  return (
    <div className="notice">
      <h3>Payment instructions</h3>
      {isInr && (link ? <p><a href={link}>Pay via UPI</a></p> : <p className="muted">No UPI ID set.</p>)}
      {(!isInr || rows.length > 0) &&
        (rows.length ? (
          <dl>
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="muted">No bank details set.</p>
        ))}
    </div>
  );
}
