import type { Invoice, LineItem } from '../types';

type Props = { invoice: Invoice; onChange: (inv: Invoice) => void };

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

export default function InvoiceForm({ invoice, onChange }: Props) {
  const set = (patch: Partial<Invoice>) => onChange({ ...invoice, ...patch });
  const setItem = (idx: number, patch: Partial<LineItem>) =>
    set({ lineItems: invoice.lineItems.map((li, i) => (i === idx ? { ...li, ...patch } : li)) });
  const num = (v: string) => (v === '' ? 0 : Number(v));

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <label>
        Client name
        <input value={invoice.clientName} onChange={(e) => set({ clientName: e.target.value })} />
      </label>
      <label>
        Currency
        <select value={invoice.currency} onChange={(e) => set({ currency: e.target.value })}>
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Tax rate (%)
        <input
          type="number"
          min="0"
          step="any"
          value={invoice.taxRate}
          onChange={(e) => set({ taxRate: Math.max(0, num(e.target.value)) })}
        />
      </label>
      <h3>Line items</h3>
      {invoice.lineItems.map((li, i) => (
        <div className="row" key={i}>
          <input
            placeholder="Description"
            aria-label="Description"
            value={li.description}
            onChange={(e) => setItem(i, { description: e.target.value })}
          />
          <input
            type="number"
            min="0"
            step="any"
            aria-label="Quantity"
            value={li.quantity}
            onChange={(e) => setItem(i, { quantity: Math.max(0, num(e.target.value)) })}
          />
          <input
            type="number"
            min="0"
            step="any"
            aria-label="Unit price"
            value={li.unitPrice}
            onChange={(e) => setItem(i, { unitPrice: Math.max(0, num(e.target.value)) })}
          />
          <button
            type="button"
            aria-label="Remove line item"
            onClick={() => set({ lineItems: invoice.lineItems.filter((_, j) => j !== i) })}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          set({ lineItems: [...invoice.lineItems, { description: '', quantity: 1, unitPrice: 0 }] })
        }
      >
        Add line item
      </button>
    </form>
  );
}
