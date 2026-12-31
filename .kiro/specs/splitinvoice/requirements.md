# Requirements

Glossary: the "System" is the SplitInvoice web app. The "Freelancer" creates invoices. The "Client" views and pays them. "Demo mode" means no Supabase configuration.

## Invoicing
1. WHEN the Freelancer adds line items and sets a tax rate, THE System SHALL compute subtotal, tax and total with integer minor-unit arithmetic.
2. WHERE no tax rate is set, THE System SHALL use 0%.
3. WHERE a deposit percent is set, THE System SHALL show the deposit (rounded) and the balance due.
4. WHEN the Freelancer chooses Download PDF, THE System SHALL produce a PDF with the split, notes and payment instructions.

## Client portal
5. WHEN a Client opens `#/invoice/<token>`, THE System SHALL show a read-only invoice with the split breakdown and payment instructions.
6. WHEN a Client opens a legacy `#/view/<encoded>` link, THE System SHALL show the same read-only page.
7. IF the token or encoded data is invalid, THEN THE System SHALL show an error instead of an invoice.
8. WHEN the Client chooses Mark as Paid, THE System SHALL mark the invoice paid through the backend, or in demo mode generate a WhatsApp and email confirmation message.

## Payments
9. THE System SHALL list payment methods by region: Paystack, Flutterwave and bank for NGN and Africa; UPI for INR; Stripe, PayPal and Wise for international.
10. WHEN a payment link exists, THE System SHALL show a QR code and a copy button for it.

## Freemium
11. WHILE the Freelancer has created 3 invoices in the current calendar month and has no license or subscription, THE System SHALL block new invoices and show a paywall.
12. WHEN a new calendar month begins, THE System SHALL reset the count.
13. WHERE a Paystack or Stripe payment link is configured, THE System SHALL show it on the paywall; otherwise it SHALL show a message that checkout is not configured.
14. WHEN the Freelancer enters a valid license code in demo mode, THE System SHALL unlock unlimited invoices. The check is client-side only and is not secure.
15. WHERE Supabase is enabled, THE System SHALL enforce the limit in the database.

## Reminders
16. WHEN an invoice is past its due date and unpaid, THE System SHALL show it as overdue.
17. WHEN the Freelancer chooses Remind, THE System SHALL offer a WhatsApp link and an email draft.
18. WHERE an invoice is recurring, THE System SHALL generate the next invoice from its schedule.

## Dashboard
19. THE System SHALL show Total Outstanding, Overdue Amount, Paid This Month and recent invoices, per currency.
20. WHEN the Freelancer chooses Duplicate or Mark paid, THE System SHALL apply the action to that invoice.

## Auth fallback
21. WHERE Supabase is configured and demo mode is off, THE System SHALL require sign-in (magic link or password) for owner routes.
22. WHERE Supabase is not configured, THE System SHALL run in demo mode, show a banner that data stays in the browser, and SHALL NOT crash.
