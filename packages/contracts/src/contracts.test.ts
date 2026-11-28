import { describe, expect, it } from 'vitest';
import { moneySchema, problemDetailsSchema } from './index.js';

describe('moneySchema', () => {
  it('accepts minor units as a string', () => {
    expect(moneySchema.safeParse({ amountMinor: '12345', currency: 'BRL' }).success).toBe(true);
    expect(moneySchema.safeParse({ amountMinor: '-500', currency: 'PYG' }).success).toBe(true);
  });

  it('rejects numbers, decimals and unknown currencies', () => {
    expect(moneySchema.safeParse({ amountMinor: 123, currency: 'BRL' }).success).toBe(false);
    expect(moneySchema.safeParse({ amountMinor: '12.5', currency: 'BRL' }).success).toBe(false);
    expect(moneySchema.safeParse({ amountMinor: '1', currency: 'XXX' }).success).toBe(false);
  });
});

describe('problemDetailsSchema', () => {
  it('requires a stable code', () => {
    expect(
      problemDetailsSchema.safeParse({ type: 'about:blank', title: 'x', status: 400 }).success,
    ).toBe(false);
  });
});
