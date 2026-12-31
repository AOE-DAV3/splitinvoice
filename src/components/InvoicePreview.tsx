import type { Invoice } from '../types';
import { computeTotals, formatMoney } from '../lib/tax';

export default function InvoicePreview({ invoice }: { invoice: Invoice }) {
  const t = computeTotals(invoice.lineItems, invoice.taxRate);
  const m = (n: number) => formatMoney(n, invoice.currency);
  return (
    <div className="preview">
      <h2>Invoice {invoice.id}</h2>
      <p>
        Bill to: <strong>{invoice.clientName || '-'}</strong>
        <br />
        Date: {invoice.createdAt.slice(0, 10)} · Status: {invoice.status}
      </p>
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
        </tfoot>
      </table>
    </div>
  );
}
