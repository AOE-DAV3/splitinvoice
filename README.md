# SplitInvoice

Mobile-first invoicing for freelancers. Add line items, split tax, take a deposit, send a client link, and get paid via Paystack, Flutterwave, bank transfer, UPI, Stripe, PayPal or Wise. React + Vite + TypeScript, optional Supabase backend, free to host.

Live demo: https://aoe-dav3.github.io/splitinvoice/ (available once GitHub Pages is enabled and the workflow has run on `main`).

## Features
- Integer minor-unit totals with tax, deposit and balance due.
- PDF download (jsPDF) and a client portal at `#/invoice/<token>` with payment instructions, QR codes, copy buttons and Mark as Paid.
- Dashboard: Total Outstanding, Overdue Amount, Paid This Month, recent invoices. Remind (WhatsApp or email), Duplicate, Recurring, Mark paid.
- Freemium: 3 invoices per calendar month, then a paywall with Paystack or Stripe checkout links and license-code unlock.
- Works with no setup in demo mode. Add Supabase for accounts, cloud storage and a portal that works across devices.

## Architecture
- Static single-page app with hash routing, so it deploys to any static host without redirect rules.
- `src/lib/backend.ts` picks a backend at build time: `LocalBackend` (localStorage, demo mode) or `SupabaseBackend` (supabase-js with the public anon key).
- Routes: `#/` dashboard and editor, `#/settings`, `#/login`, `#/invoice/<token>` client portal. The legacy `#/view/<encoded>` link still works. In demo mode the share link embeds the invoice data so it works on other devices; logos are not embedded.
- Supabase: tables with row level security (owners see only their rows). Anonymous clients have no table access; the portal calls the `get_invoice_by_token` and `mark_invoice_paid` RPCs, keyed by an unguessable 128-bit token. A trigger enforces the free limit in the database.
- The repo does not depend on any AI tool or credits to build, test or run.

## Local development
```
npm install
cp .env.example .env.local   # optional; skip for demo mode
npm run dev
npm test
npm run build
```

## Environment variables
All are build-time, optional, and public. They are inlined into the browser bundle, so never put secrets in them.

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL | empty (demo mode) |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon (public) key. Never use the service-role key. | empty (demo mode) |
| `VITE_DEMO_MODE` | `true` forces demo mode even if Supabase is set | `false` |
| `VITE_PAYSTACK_PAYMENT_LINK` | Paystack payment page for the Pro upgrade | empty (button hidden) |
| `VITE_STRIPE_PAYMENT_LINK` | Stripe payment link for the Pro upgrade | empty (button hidden) |
| `VITE_BASE` | Vite base path: `/splitinvoice/` on GitHub Pages, `/` elsewhere | `/` |

## Supabase setup
1. Create a free project at [supabase.com](https://supabase.com).
2. Open SQL Editor, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and run it. It creates the tables, row level security policies, the portal RPCs, the free-limit trigger and the profile trigger.
3. In Project Settings > API copy the project URL and the `anon` public key into `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Do not use the `service_role` key anywhere in this app.
4. In Authentication > URL Configuration, set the Site URL to your deployed URL and add it (and `http://localhost:5173/`) to Redirect URLs. **Magic-link sign-in fails unless the redirect URL is added in the Supabase Auth settings.** For GitHub Pages the URL is `https://<user>.github.io/splitinvoice/`.
5. Rebuild or redeploy so the variables are picked up.

The SQL has not been run against a live project in CI, so test it on a fresh project first.

## Deployment
Without variables every host builds in demo mode.

### GitHub Pages
`.github/workflows/deploy.yml` runs tests, builds with `VITE_BASE=/splitinvoice/` and publishes `dist` on pushes to `main`.
1. Settings > Pages > Source: GitHub Actions.
2. Settings > Secrets and variables > Actions > **Variables** tab > New repository variable. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PAYSTACK_PAYMENT_LINK` and `VITE_STRIPE_PAYMENT_LINK` as needed. Use Variables, not Secrets: the values end up in the public bundle anyway.
3. If `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is empty, the workflow sets `VITE_DEMO_MODE=true`. Otherwise it uses your `VITE_DEMO_MODE` variable, defaulting to `false`.

### Vercel
Import the repo. Framework preset Vite, build `npm run build`, output `dist` (see `vercel.json`). Add the `VITE_*` variables in Project Settings > Environment Variables. Leave `VITE_BASE` unset (defaults to `/`). Add the Vercel URL to Supabase Redirect URLs.

### Netlify
Import the repo. `netlify.toml` sets build `npm run build` and publish `dist`. Add the `VITE_*` variables under Site configuration > Environment variables. Leave `VITE_BASE` unset. Add the Netlify URL to Supabase Redirect URLs.

### Cloudflare Pages
Create a Pages project from the repo. Build command `npm run build`, output directory `dist`, and set the `VITE_*` variables in Settings > Variables. Leave `VITE_BASE` unset. Hash routing needs no `_redirects` file. Add the Pages URL to Supabase Redirect URLs.

## Freemium and license codes
- Demo mode counts invoices in localStorage (3 per calendar month). With Supabase, a database trigger enforces the limit and unlimited use requires an active row in `subscriptions`.
- Pro upgrade buttons open your Paystack or Stripe payment link. After paying, the customer enters a license code in the paywall (demo and Supabase mode).
- **License codes are client-side only and not secure.** The format (`SI-XXXX-XXXX-XXXX`, last block a checksum) is validated in the browser, and the source is public, so anyone can generate a valid code or edit localStorage. Treat it as an honor system for early users. Real enforcement needs a server-side payment webhook (Paystack or Stripe) that writes to `subscriptions` using the service-role key, kept out of the client. That webhook is not built yet.
- **Supabase mode:** the paywall code form calls the `redeem_license` RPC (in `supabase/schema.sql`), which re-implements the same public checksum and upserts an `active` row in `subscriptions` for the signed-in user. It is just as insecure as the client check: anyone can mint a valid code and lift their own limit. Drop the function when a webhook exists. Alternatively, upgrade a customer by hand: in the SQL editor, `insert into subscriptions (user_id, status, provider) values ('<user uuid>', 'active', 'manual') on conflict (user_id) do update set status = 'active';`. A Paystack/Stripe webhook that writes this row with the service-role key is future work, and nothing upgrades accounts automatically yet.
- Invoice saves go through the `save_invoice` RPC so the invoice and its items are written in one transaction. Apply the updated `supabase/schema.sql` to existing projects. The SQL has not been run against a live project in this repo.
- To issue codes as the owner: `node scripts/make-license.mjs 5` prints five codes. Send one to each paying customer.

## Tests
```
npm test        # vitest, jsdom
npm run build   # tsc --noEmit && vite build
```

## AI instructions
`.kiro/steering/` holds the AI assistant instructions, `.kiro/specs/splitinvoice/` the requirements, design and tasks, and `.kiro/hooks/` editor automation hooks.
