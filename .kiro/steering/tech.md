# Tech

- React + Vite + TypeScript single-page app with hash routing (works on any static host).
- PDF generation in the browser with jspdf. Money is stored as integer minor units.
- Backend abstraction in `src/lib/backend.ts`: `LocalBackend` (demo, localStorage) and `SupabaseBackend` (supabase-js). Chosen at build time from `VITE_*` env vars; the app never crashes without them.
- Supabase schema, RLS, RPCs (`get_invoice_by_token`, `mark_invoice_paid`) and the free-tier trigger live in `supabase/schema.sql`.
- Only the Supabase anon key is used in the client. Never expose the service_role key.
- License codes (`SI-XXXX-XXXX-XXXX`, `src/lib/limits.ts`) are client-side only and not secure. Real enforcement needs a payment webhook writing `subscriptions`.
- Reminder email sending is a scaffold; real sending belongs in a serverless function.
- `VITE_BASE` sets the Vite base path (`/splitinvoice/` on GitHub Pages, `/` elsewhere).
- Tests with vitest (jsdom).
