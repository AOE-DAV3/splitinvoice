import type { Invoice } from '../types';

export function newInvoice(): Invoice {
  return {
    id: Date.now().toString(36).toUpperCase(),
    clientName: '',
    lineItems: [{ description: '', quantity: 1, unitPrice: 0 }],
    taxRate: 0,
    currency: 'INR',
    status: 'draft',
    createdAt: new Date().toISOString(),
  };
}
