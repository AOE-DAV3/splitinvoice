import type { Invoice, Payee } from '../types';
import { computeSplit } from './tax';
import { formatMoney } from './tax';

export type PayStage = 'full' | 'deposit' | 'balance';

/** Amount in minor units for a payment stage. */
export function amountDue(inv: Invoice, stage: PayStage = 'full'): number {
  const s = computeSplit(inv.lineItems, inv.taxRate, inv.depositPercent);
  return stage === 'deposit' ? s.deposit : stage === 'balance' ? s.balanceDue : s.total;
}

/** The stage to ask for first: the deposit when one is set, otherwise the full amount. */
export const defaultStage = (inv: Invoice): PayStage => (inv.depositPercent > 0 && inv.depositPercent < 100 ? 'deposit' : 'full');

/** UPI deep link for INR invoices. Returns null when no UPI id is set. Amount defaults to the invoice total. */
export function upiLink(inv: Invoice, payee: Payee, amountMinor?: number): string | null {
  if (!payee.upiId.trim()) return null;
  const amount = amountMinor ?? amountDue(inv, 'full');
  const q = [
    ['pa', payee.upiId.trim()],
    ['pn', payee.name.trim()],
    ['am', (amount / 100).toFixed(2)],
    ['cu', 'INR'],
    ['tn', `Invoice ${inv.id}`],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `upi://pay?${q}`;
}

export function bankDetails(payee: Payee): [string, string][] {
  const rows: [string, string][] = [
    ['Bank', payee.bankName],
    ['Account name', payee.accountName || payee.name],
    ['Account number', payee.accountNumber],
    ['IFSC / SWIFT / Routing', payee.routing],
  ];
  return rows.filter(([, v]) => v.trim() !== '');
}

export type Region = 'africa' | 'india' | 'international';

const AFRICA = new Set(['NGN', 'GHS', 'KES', 'ZAR', 'UGX', 'TZS', 'RWF', 'XOF', 'XAF', 'EGP', 'MAD', 'ZMW', 'BWP']);

export function regionForCurrency(currency: string): Region {
  const c = currency.toUpperCase();
  return c === 'INR' ? 'india' : AFRICA.has(c) ? 'africa' : 'international';
}

export type PaymentMethod = {
  id: 'upi' | 'paystack' | 'flutterwave' | 'stripe' | 'paypal' | 'wise' | 'bank';
  label: string;
  /** Link to open (https or upi://). Absent for bank transfer. */
  url?: string;
  /** Text to encode in a QR code. Absent for bank transfer. */
  qrPayload?: string;
  /** Key/value rows for bank transfer. */
  details?: [string, string][];
  /** Suggested note, e.g. for manual transfers. */
  reference: string;
};

const isHttp = (u: string) => /^https?:\/\//i.test(u.trim());

/**
 * Payment methods ordered by relevance to the invoice currency's region:
 * Africa: Paystack, Flutterwave, bank. India: UPI, bank. Elsewhere: Stripe, PayPal, Wise, bank.
 * Only methods the payee configured are returned. Link values must be http(s).
 */
export function paymentMethods(inv: Invoice, payee: Payee, amountMinor?: number): PaymentMethod[] {
  const amount = amountMinor ?? amountDue(inv, defaultStage(inv));
  const reference = `Invoice ${inv.id}`;
  const link = (id: PaymentMethod['id'], label: string, url: string): PaymentMethod | null =>
    isHttp(url) ? { id, label, url: url.trim(), qrPayload: url.trim(), reference } : null;

  const upi = upiLink(inv, payee, amount);
  const all: Record<PaymentMethod['id'], PaymentMethod | null> = {
    upi: upi && inv.currency.toUpperCase() === 'INR' ? { id: 'upi', label: 'UPI', url: upi, qrPayload: upi, reference } : null,
    paystack: link('paystack', 'Paystack', payee.paystackLink),
    flutterwave: link('flutterwave', 'Flutterwave', payee.flutterwaveLink),
    stripe: link('stripe', 'Card (Stripe)', payee.stripeLink),
    paypal: link('paypal', 'PayPal', payee.paypalLink),
    wise: link('wise', 'Wise', payee.wiseLink),
    bank: null,
  };
  const bank = bankDetails(payee);
  if (bank.length) all.bank = { id: 'bank', label: 'Bank transfer', details: bank, reference };

  const order: Record<Region, PaymentMethod['id'][]> = {
    africa: ['paystack', 'flutterwave', 'bank', 'stripe', 'paypal', 'wise'],
    india: ['upi', 'bank', 'stripe', 'paypal', 'wise', 'paystack', 'flutterwave'],
    international: ['stripe', 'paypal', 'wise', 'bank', 'paystack', 'flutterwave'],
  };
  return order[regionForCurrency(inv.currency)].map((id) => all[id]).filter((m): m is PaymentMethod => !!m);
}

/** Plain text transfer details the client can copy. */
export function transferDetailsText(inv: Invoice, payee: Payee, amountMinor?: number): string {
  const amount = amountMinor ?? amountDue(inv, defaultStage(inv));
  const lines = [`Invoice ${inv.id}`, `Amount: ${formatMoney(amount, inv.currency)}`];
  if (payee.name.trim()) lines.push(`Pay to: ${payee.name.trim()}`);
  for (const [k, v] of bankDetails(payee)) lines.push(`${k}: ${v}`);
  if (inv.dueDate) lines.push(`Due: ${inv.dueDate}`);
  lines.push(`Reference: Invoice ${inv.id}`);
  return lines.join('\n');
}

/** QR code as a PNG data URL. qrcode is loaded lazily. */
export async function qrDataUrl(payload: string, size = 240): Promise<string> {
  const QR = await import('qrcode');
  return QR.toDataURL(payload, { width: size, margin: 1, errorCorrectionLevel: 'M' });
}
