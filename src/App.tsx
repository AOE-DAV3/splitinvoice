import { useState } from 'react';
import InvoiceForm from './components/InvoiceForm';
import InvoicePreview from './components/InvoicePreview';
import { newInvoice } from './lib/invoice';
import { downloadInvoicePdf } from './lib/pdf';
import './styles.css';

export default function App() {
  const [invoice, setInvoice] = useState(newInvoice);
  return (
    <main>
      <h1>SplitInvoice</h1>
      <div className="grid">
        <section>
          <InvoiceForm invoice={invoice} onChange={setInvoice} />
        </section>
        <section>
          <InvoicePreview invoice={invoice} />
          <button type="button" onClick={() => downloadInvoicePdf(invoice)}>
            Download PDF
          </button>
        </section>
      </div>
    </main>
  );
}
