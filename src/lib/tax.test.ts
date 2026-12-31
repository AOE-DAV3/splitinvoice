import { describe, expect, it } from 'vitest';
import { computeTotals } from './tax';

describe('computeTotals', () => {
  it('computes subtotal, tax and total', () => {
    const t = computeTotals(
      [
        { description: 'a', quantity: 2, unitPrice: 50 },
        { description: 'b', quantity: 1, unitPrice: 100 },
      ],
      18,
    );
    expect(t.subtotal).toBe(20000);
    expect(t.tax).toBe(3600);
    expect(t.total).toBe(23600);
  });

  it('defaults to 0% tax for invalid or negative rates', () => {
    const items = [{ description: 'a', quantity: 1, unitPrice: 10 }];
    expect(computeTotals(items, NaN).tax).toBe(0);
    expect(computeTotals(items, -5).tax).toBe(0);
  });

  it('avoids floating point drift', () => {
    const t = computeTotals([{ description: 'a', quantity: 3, unitPrice: 0.1 }], 0);
    expect(t.subtotal).toBe(30);
  });

  it('split line taxes always sum to total tax', () => {
    const t = computeTotals(
      [
        { description: 'a', quantity: 1, unitPrice: 0.01 },
        { description: 'b', quantity: 1, unitPrice: 0.01 },
        { description: 'c', quantity: 1, unitPrice: 0.01 },
      ],
      33.33,
    );
    expect(t.lineTaxes.reduce((a, b) => a + b, 0)).toBe(t.tax);
  });

  it('handles empty items', () => {
    const t = computeTotals([], 18);
    expect(t).toMatchObject({ subtotal: 0, tax: 0, total: 0 });
  });
});
