export type LineItem = { description: string; quantity: number; unitPrice: number };

export type Invoice = {
  id: string;
  clientName: string;
  lineItems: LineItem[];
  taxRate: number; // percent
  currency: string; // ISO code, e.g. INR, USD
  status: 'draft' | 'sent' | 'paid';
  createdAt: string; // ISO date
};
