import InvoicePreview from './InvoicePreview';
import PaymentInstructions from './PaymentInstructions';
import { decodeInvoice } from '../lib/share';

export default function ClientView({ encoded }: { encoded: string }) {
  const data = decodeInvoice(encoded);
  if (!data) {
    return (
      <main>
        <h1>SplitInvoice</h1>
        <div className="notice" role="alert">
          This invoice link is invalid or damaged. Please ask the sender for a new link.
        </div>
      </main>
    );
  }
  return (
    <main>
      <h1>Invoice from {data.payee.name || 'your freelancer'}</h1>
      <section>
        <InvoicePreview invoice={data.invoice} />
        <PaymentInstructions invoice={data.invoice} payee={data.payee} />
      </section>
    </main>
  );
}
