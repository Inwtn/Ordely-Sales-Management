import { describe, expect, it } from 'vitest';
import { apportion, itemCost, orderResult } from './result.js';

describe('apportion', () => {
  const weights = (values: bigint[]) => new Map(values.map((value, i) => [`o${i}`, value]));
  const total = (parts: Map<string, bigint>) => [...parts.values()].reduce((s, v) => s + v, 0n);

  it('splits proportionally and always adds up to the total', () => {
    expect([...apportion(100n, weights([1n, 1n, 1n]))].sort()).toEqual([
      ['o0', 34n],
      ['o1', 33n],
      ['o2', 33n],
    ]);
    const parts = apportion(1_000n, weights([3n, 7n, 11n, 13n, 17n]));
    expect(total(parts)).toBe(1_000n);
    for (const [key, value] of parts) {
      const exact = Number(1_000n * weights([3n, 7n, 11n, 13n, 17n]).get(key)!) / 51;
      expect(Math.abs(Number(value) - exact)).toBeLessThan(1);
    }
  });

  it('gives nothing when nobody has a weight', () => {
    expect(apportion(50n, weights([0n, 0n])).size).toBe(0);
    expect(apportion(50n, weights([])).size).toBe(0);
    expect(apportion(50n, weights([0n, 5n])).get('o1')).toBe(50n);
    expect(() => apportion(-1n, weights([1n]))).toThrow(RangeError);
  });
});

describe('order result', () => {
  const bought = itemCost({
    quantity: 2,
    allocatedQuantity: 2,
    allocatedCostMinor: 6_000n,
    pendingEstimateMinor: null,
  });
  const half = {
    quantity: 2,
    allocatedQuantity: 1,
    allocatedCostMinor: 3_000n,
    pendingEstimateMinor: 3_500n,
  };

  it('keeps estimated and realized apart', () => {
    expect(orderResult(20_000n, 500n, [bought, itemCost(half)])).toEqual({
      estimatedCostMinor: 12_500n,
      realizedCostMinor: null,
      expensesMinor: 500n,
      estimatedProfitMinor: 7_000n,
      realizedProfitMinor: null,
    });
    expect(orderResult(10_000n, 500n, [bought]).realizedProfitMinor).toBe(3_500n);
  });

  it('never treats a missing estimate as zero', () => {
    const unknown = itemCost({ ...half, pendingEstimateMinor: null });
    expect(unknown.estimatedMinor).toBeNull();
    expect(orderResult(10_000n, 0n, [bought, unknown])).toMatchObject({
      estimatedCostMinor: null,
      estimatedProfitMinor: null,
    });
  });
});
