import { describe, expect, it } from 'vitest';
import { costInBase } from './cost.js';

describe('costInBase', () => {
  const base = { baseCurrency: 'BRL' as const };

  it('keeps a cost in the base currency', () => {
    const input = { ...base, quantity: 3, unitCostMinor: 1_050n, currency: 'BRL' as const };
    expect(costInBase({ ...input, exchangeRate: '1' })).toBe(3_150n);
  });

  it('converts dollars and guaranis, rounding once for the whole quantity', () => {
    expect(
      costInBase({
        ...base,
        quantity: 3,
        unitCostMinor: 333n,
        currency: 'USD',
        exchangeRate: '5.4321',
      }),
    ).toBe(5_427n);
    expect(
      costInBase({
        ...base,
        quantity: 2,
        unitCostMinor: 150_000n,
        currency: 'PYG',
        exchangeRate: '0.00072',
      }),
    ).toBe(21_600n);
  });
});
