# SplitInvoice

Freelancer invoicing MVP with tax split and PDF generation. React + Vite + TypeScript, no backend. All data stays in your browser (localStorage).

## Features
- Line items with a configurable tax rate and a rounding-safe totals/tax split (integer minor units).
- Live preview and PDF download (jsPDF).
- Saved invoice list. The free plan allows 3 new invoices per calendar month (client-side only, not tamper-proof).
- Mark as sent: UPI deep link for INR, bank details for other currencies. Payment settings are stored locally.
- Shareable read-only client page at `#/view/<base64url invoice>`. The link embeds the invoice and your payment details.
- Payment reminders are shown as a paid-plan teaser only.

## Development
```
npm install
npm run dev
npm test
npm run build
```

## Deployment
`.github/workflows/deploy.yml` builds and publishes `dist` to GitHub Pages on pushes to `main`. Enable Pages with source "GitHub Actions" in the repository settings. The app is served from `/splitinvoice/` (see `base` in `vite.config.ts`).

## Live demo
https://aoe-dav3.github.io/splitinvoice/

The URL goes live once GitHub Pages is enabled (source: GitHub Actions) and the workflow is merged to `main`.

## Monetization plan
- Free: 3 invoices per month.
- Paid plan (planned): unlimited invoices, automatic payment reminders, custom branding, cloud sync.
- Pricing to be validated with early users before any billing is built.

## AI instructions
`.kiro/steering/` holds the AI assistant instructions (product, tech, conventions). `.kiro/hooks/` holds editor automation hooks.
