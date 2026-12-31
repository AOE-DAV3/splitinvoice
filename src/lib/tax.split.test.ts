import { describe, expect, it } from 'vitest';
import { computeSplit } from './tax';

const items = [{ description: 'Work', quantity: 1, unitPrice: 100 }];

describe('computeSplit', () => {
  it('splits deposit and balance with tax', () => {
    const s = computeSplit(items, 18, 50);
    expect(s.subtotal).toBe(10000);
    expect(s.tax).toBe(1800);
    expect(s.total).toBe(11800);
    expect(s.deposit).toBe(5900);
    expect(s.balanceDue).toBe(5900);
  });
  it('rounds deposit and keeps deposit + balance == total', () => {
    const s = computeSplit([{ description: 'x', quantity: 1, unitPrice: 33.33 }], 0, 33);
    expect(s.total).toBe(3333);
    expect(s.deposit).toBe(1100); // 1099.89 -> 1100
    expect(s.deposit + s.balanceDue).toBe(s.total);
  });
  it('handles 0% and 100% deposit', () => {
    expect(computeSplit(items, 0, 0)).toMatchObject({ deposit: 0, balanceDue: 10000 });
    expect(computeSplit(items, 0, 100)).toMatchObject({ deposit: 10000, balanceDue: 0 });
  });
  it('clamps out-of-range deposit percent', () => {
    expect(computeSplit(items, 0, 150).deposit).toBe(10000);
    expect(computeSplit(items, 0, -5).deposit).toBe(0);
    expect(computeSplit(items, 0, NaN).deposit).toBe(0);
  });
});
