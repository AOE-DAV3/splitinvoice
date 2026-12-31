# Design

## Data model
`Invoice` (src/types.ts): id, clientName, optional clientEmail, lineItems, taxRate, currency, status (`draft|sent|paid`, `overdue` derived by `getStatus`), createdAt, dueDate, depositPercent, publicToken, notes, recurring (`none|weekly|monthly`), optional paidAt. `Payee` holds payout settings (bank, UPI, Paystack, Flutterwave, Stripe, PayPal, Wise links), logo and plan. Older stored and shared data load through `normalizeInvoice`.

## Modules (src/lib)
- `tax`: totals and split (subtotal, tax, total, deposit, balance due).
- `env`: `VITE_*` config and `backendEnabled()`.
- `token`: 128-bit public tokens and portal route parsing.
- `backend`: `Backend` interface with `LocalBackend` and `SupabaseBackend`.
- `limits`: free limit, license codes, usage label, limit error mapping.
- `payment`: payment methods by region, QR data URLs, transfer text.
- `reminders`: WhatsApp and mailto reminders, dashboard stats, duplicate, recurring.
- `share`: legacy `#/view/<enc>` encoding and `clientLink`.
- `pdf`, `storage`, `invoice`, `logo`.

## Routes
`#/` dashboard and editor, `#/settings`, `#/login`, `#/invoice/<token>` portal, `#/view/<enc>` legacy portal.

## Supabase
`supabase/schema.sql`: tables profiles, invoices, invoice_items, invoice_usage, subscriptions with RLS (owners only). Anonymous users have no table access; the portal uses SECURITY DEFINER RPCs `get_invoice_by_token` and `mark_invoice_paid`. A BEFORE INSERT trigger raises `free_limit_reached` after 3 invoices per calendar month unless the owner has an active subscription.

## Deployment
Static build. `VITE_BASE` is `/splitinvoice/` on GitHub Pages and `/` elsewhere. The Pages workflow reads repository variables and falls back to demo mode when Supabase variables are empty.

## Limits
Demo mode counts invoices in localStorage and uses client-side license codes (not secure). Supabase mode enforces in the database; subscriptions must be written server-side.
