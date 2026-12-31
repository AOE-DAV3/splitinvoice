# Product

SplitInvoice is a mobile-first invoicing tool for freelancers, built for Nigeria, India and international clients.

## Flow
1. Add line items, tax rate, due date and optional deposit percent.
2. See the split: subtotal, tax, total, deposit and balance due.
3. Download a PDF or share a client portal link (`#/invoice/<token>`, WhatsApp or copy).
4. The client sees payment instructions with QR codes (Paystack, Flutterwave, bank, Stripe, PayPal, Wise, UPI) and can mark the invoice as paid.
5. The freelancer tracks outstanding, overdue and paid amounts on the dashboard and sends reminders.

## Pricing
Freemium: 3 invoices per calendar month are free. Pro is unlimited ($5-$9/mo or NGN 5,000/mo), sold through Paystack or Stripe payment links.

## Modes
- Demo mode (no env): data stays in the browser (localStorage).
- Supabase mode: auth, cloud storage, public portal RPCs and database-enforced limits.
