# Design

## Data model
```ts
type Invoice = {
  id: string;
  clientName: string;
  lineItems: { description: string; quantity: number; unitPrice: number }[];
  taxRate: number; // percent
  currency: string; // ISO code, e.g. INR, USD
  status: 'draft' | 'sent' | 'paid';
  createdAt: string; // ISO date
};
```

## UI
Single-page app: an invoice form (client, line items, tax rate, currency) on one side and a live preview on the other, with a Download PDF button. Marking as sent reveals payment instructions and a share link.

## Modules
- `lib/totals`: subtotal, tax, total calculation.
- `lib/pdf`: PDF generation from an Invoice.
- `lib/payment`: UPI deep link builder and bank details formatting.
- `lib/storage`: localStorage persistence and monthly usage counter.
- `lib/share`: encode/decode an invoice to a URL-safe string.

## Client page
Hash route `#/view/<encoded>`, where `<encoded>` is the base64url JSON of the invoice. The page is read-only and needs no backend.

## Limits
Free tier counts invoices created in the current month in localStorage (client-side only, not tamper-proof until a serverless backend exists).
