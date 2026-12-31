export type LineItem = { description: string; quantity: number; unitPrice: number };

export type Recurring = 'none' | 'weekly' | 'monthly';
/** Status persisted with the invoice. "overdue" is derived, see getStatus(). */
export type StoredStatus = 'draft' | 'sent' | 'paid';
export type InvoiceStatus = StoredStatus | 'overdue';

export type Invoice = {
  id: string;
  clientName: string;
  lineItems: LineItem[];
  taxRate: number; // percent
  currency: string; // ISO code, e.g. INR, USD
  status: StoredStatus;
  createdAt: string; // ISO date
  dueDate: string; // ISO date (YYYY-MM-DD) or '' when none
  depositPercent: number; // 0..100, share of the total due up front
  publicToken: string; // unguessable token for the client portal link
  notes: string;
  recurring: Recurring;
  clientEmail?: string;
  /** ISO timestamp set when the invoice is marked paid. */
  paidAt?: string;
};

export type Plan = 'free' | 'pro';

/** Payee / profile. Flat string fields so the settings form can edit them generically. */
export type Payee = {
  name: string;
  upiId: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  routing: string; // IFSC / SWIFT / routing number
  paystackLink: string;
  flutterwaveLink: string;
  stripeLink: string;
  paypalLink: string;
  wiseLink: string;
  logoDataUrl: string;
  plan: Plan;
};
