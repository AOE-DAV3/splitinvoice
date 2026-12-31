import type { Invoice } from '../types';
import { getStatus } from '../lib/invoice';
import { computeSplit, formatMoney } from '../lib/tax';

export default function InvoicePreview({ invoice }: { invoice: Invoice }) {
  const t = computeSplit(invoice.lineItems, invoice.taxRate, invoice.depositPercent);
  const m = (n: number) => formatMoney(n, invoice.currency);
  const status = getStatus(invoice);
  return (
    <div className="preview">
      <h2>Invoice {invoice.id}</h2>
      <p>
        Bill to: <strong>{invoice.clientName || '-'}</strong>
        <br />
        Date: {invoice.createdAt.slice(0, 10)}
        {invoice.dueDate && <> · Due: {invoice.dueDate}</>} · <span className={`badge ${status}`}>{status}</span>
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((li, i) => (
              <tr key={i}>
                <td>{li.description || '-'}</td>
                <td>{li.quantity}</td>
                <td>{m(Math.round(li.unitPrice * 100))}</td>
                <td>{m(t.lineAmounts[i])}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>Subtotal</td>
              <td>{m(t.subtotal)}</td>
            </tr>
            <tr>
              <td colSpan={3}>Tax ({invoice.taxRate}%)</td>
              <td>{m(t.tax)}</td>
            </tr>
            <tr>
              <td colSpan={3}>
                <strong>Total</strong>
              </td>
              <td>
                <strong>{m(t.total)}</strong>
              </td>
            </tr>
            {invoice.depositPercent > 0 && (
              <>
                <tr>
                  <td colSpan={3}>Deposit ({invoice.depositPercent}%)</td>
                  <td>{m(t.deposit)}</td>
                </tr>
                <tr>
                  <td colSpan={3}>
                    <strong>Balance due</strong>
                  </td>
                  <td>
                    <strong>{m(t.balanceDue)}</strong>
                  </td>
                </tr>
              </>
            )}
          </tfoot>
        </table>
      </div>
      {invoice.notes && <p className="muted">{invoice.notes}</p>}
    </div>
  );
}
