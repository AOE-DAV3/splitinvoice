# Launch kit

## Positioning
SplitInvoice is a fast way for a freelancer to send an invoice that clients can pay from their phone. It shows tax and deposit clearly, lists local payment options (Paystack, bank transfer, UPI, Stripe, PayPal, Wise) with QR codes, and tracks who still owes you. No sign-up needed to try it.

Target: freelancers and small studios in Nigeria, India and elsewhere who invoice over WhatsApp.

## Pricing
- Free: 3 invoices per calendar month.
- Pro: unlimited invoices, $5-$9 per month, or NGN 5,000 per month for Nigerian customers. Validate the price with the first 10 customers before changing it.

## Posts
**1. WhatsApp status or broadcast**
Freelancers: I built a free invoice tool. Add your items, tax and deposit, and send your client one link they can open on their phone and pay from. Try it, no sign-up: https://aoe-dav3.github.io/splitinvoice/

**2. X**
Built SplitInvoice for freelancers who invoice on WhatsApp. One link shows the invoice, the deposit and balance, and payment options with QR codes (Paystack, bank, UPI, Stripe). 3 invoices a month free, no account needed. https://aoe-dav3.github.io/splitinvoice/

**3. Reddit (r/freelance)**
Title: I made a free invoice link tool that shows tax, deposit and balance clearly
Body: I kept sending PDFs and then chasing clients to ask how to pay. SplitInvoice gives the client a link with the invoice, a deposit/balance split and payment instructions, and lets them tap Mark as Paid. It has an overdue dashboard and WhatsApp reminders. Free for 3 invoices a month. I would like feedback on what is missing.

**4. Reddit (r/SideProject)**
Title: Launched SplitInvoice, a static invoicing app that runs with or without a backend
Body: React + Vite, hash routing, deploys free on Pages, Vercel, Netlify or Cloudflare. Runs in local demo mode with no setup, or with Supabase for accounts and a cross-device client portal. Freemium with Paystack or Stripe payment links. Looking for early users and blunt feedback.

**5. LinkedIn or a freelancer community**
If you invoice clients in Naira, Rupees or Dollars, I built a tool that puts the right payment option first for each client and shows a clear deposit and balance. It is free for 3 invoices a month. Message me if you want a Pro code for early feedback.

## Onboarding steps for a new user
1. Open the app and tap "Try a sample invoice" to see how it looks.
2. Go to Settings and add your payout details: bank, Paystack or Flutterwave link, UPI ID, Stripe, PayPal and Wise links. Optionally upload a logo.
3. Create an invoice: client, items, tax, due date, deposit.
4. Use the WhatsApp or Copy link button and send it.
5. Watch the dashboard. Use Remind on overdue invoices.

## Connecting Paystack and Stripe
Two separate things:
- **Your own payout links** (your clients paying you): in Settings paste your Paystack, Flutterwave, Stripe, PayPal or Wise link. The client portal shows them with QR codes.
- **Pro upgrade checkout** (people paying for SplitInvoice Pro): create a payment page in Paystack and a Payment Link in Stripe for your Pro price. Set `VITE_PAYSTACK_PAYMENT_LINK` and `VITE_STRIPE_PAYMENT_LINK` as build variables (see README). If unset, the buttons are hidden and the paywall says checkout is not configured.

## Issuing license codes
1. After a customer pays (check your Paystack or Stripe dashboard), run `node scripts/make-license.mjs` in the repo. It prints a code like `SI-XXXX-XXXX-XXXX`. Pass a number to print several.
2. Send the code to the customer. They enter it in the paywall to unlock unlimited invoices.
3. Keep a list of which code went to which customer.

Limits: codes are validated in the browser only, so they are not secure and can be shared or forged. A code unlocks only the browser it was entered in. This is acceptable for the first customers. Before scaling, add a Paystack or Stripe webhook that writes `subscriptions` in Supabase (see README).
