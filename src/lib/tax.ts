import type { LineItem } from '../types';

export type Totals = {
  /** Per-line net amounts in minor units (e.g. paise/cents). */
  lineAmounts: number[];
  /** Per-line tax in minor units; always sums exactly to `tax`. */
  lineTaxes: number[];
  subtotal: number;
  tax: number;
  total: number;
};

const toMinor = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100);

/**
 * Computes totals in integer minor units to avoid floating point drift.
 * Tax is computed once on the subtotal (rounded half up), then split across
 * lines with the largest remainder method so the parts always sum to the whole.
 */
export function computeTotals(items: LineItem[], taxRatePercent: number): Totals {
  const rate = Number.isFinite(taxRatePercent) && taxRatePercent > 0 ? taxRatePercent : 0;
  const lineAmounts = items.map((i) => {
    const qty = Number.isFinite(i.quantity) ? i.quantity : 0;
    return Math.round(qty * toMinor(i.unitPrice));
  });
  const subtotal = lineAmounts.reduce((a, b) => a + b, 0);
  const tax = Math.round((subtotal * rate) / 100);
  const lineTaxes = splitTax(lineAmounts, subtotal, tax);
  return { lineAmounts, lineTaxes, subtotal, tax, total: subtotal + tax };
}

function splitTax(amounts: number[], subtotal: number, tax: number): number[] {
  if (subtotal <= 0 || tax <= 0) return amounts.map(() => 0);
  const exact = amounts.map((a) => (a * tax) / subtotal);
  const floors = exact.map(Math.floor);
  let remainder = tax - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floors[i] += 1;
    remainder -= 1;
  }
  return floors;
}

export function formatMoney(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

export type SplitBreakdown = Totals & {
  /** Up-front deposit in minor units: round(total * depositPercent / 100). */
  deposit: number;
  /** total - deposit. */
  balanceDue: number;
};

/** Totals plus the deposit/balance split. depositPercent is clamped to 0..100. */
export function computeSplit(items: LineItem[], taxRatePercent: number, depositPercent = 0): SplitBreakdown {
  const t = computeTotals(items, taxRatePercent);
  const pct = Number.isFinite(depositPercent) ? Math.min(100, Math.max(0, depositPercent)) : 0;
  const deposit = Math.round((t.total * pct) / 100);
  return { ...t, deposit, balanceDue: t.total - deposit };
}

/** Formats a per-currency map of minor-unit totals, e.g. "$100.00, NGN 5,000.00". "-" when empty. */
export function formatMoneyMap(m: Record<string, number>): string {
  const parts = Object.entries(m)
    .filter(([, v]) => v !== 0)
    .map(([cur, v]) => formatMoney(v, cur));
  return parts.length ? parts.join(', ') : '-';
}
