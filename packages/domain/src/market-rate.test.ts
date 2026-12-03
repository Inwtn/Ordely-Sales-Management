import { describe, expect, it } from 'vitest';
import {
  QUOTE_MAX_AGE_MS,
  defaultRateSource,
  isMarkupPercent,
  isQuoteStale,
  quoteKindsFor,
  withMarkup,
} from './index.js';

describe('quoteKindsFor', () => {
  it('offers tourism only for dollar and euro against the real', () => {
    expect(quoteKindsFor('USD', 'BRL')).toEqual(['commercial', 'tourism']);
    expect(quoteKindsFor('EUR', 'BRL')).toEqual(['commercial', 'tourism']);
    expect(quoteKindsFor('PYG', 'BRL')).toEqual(['commercial']);
  });

  it('has no quotes when the store does not sell in reais', () => {
    expect(quoteKindsFor('BRL', 'USD')).toEqual([]);
  });
});

describe('defaultRateSource', () => {
  it('follows the commercial quote unless the currency has none', () => {
    expect(defaultRateSource('USD', 'BRL')).toBe('commercial');
    expect(defaultRateSource('PYG', 'BRL')).toBe('commercial');
    expect(defaultRateSource('BRL', 'USD')).toBe('manual');
  });
});

describe('isQuoteStale', () => {
  const now = new Date('2026-12-03T12:00:00Z');
  it('keeps a quote for half an hour', () => {
    expect(isQuoteStale(new Date(now.getTime() - QUOTE_MAX_AGE_MS + 1), now)).toBe(false);
    expect(isQuoteStale(new Date(now.getTime() - QUOTE_MAX_AGE_MS), now)).toBe(true);
    expect(isQuoteStale(null, now)).toBe(true);
  });
});

describe('withMarkup', () => {
  it('adds the store margin exactly', () => {
    expect(withMarkup('5.6539', '0')).toBe('5.6539');
    expect(withMarkup('5', '4')).toBe('5.2');
    expect(withMarkup('5.6539', '6.38')).toBe('6.01461882');
  });

  it('rounds to ten decimal places once', () => {
    expect(withMarkup('0.000913', '3.5')).toBe('0.000944955');
    expect(withMarkup('0.123456789012345')).toBe('0.123456789');
    expect(withMarkup('0.00000000005')).toBe('0.0000000001');
  });

  it('rejects margins outside 0 to 100% and quotes that round to zero', () => {
    expect(isMarkupPercent('100')).toBe(true);
    expect(isMarkupPercent('100.01')).toBe(false);
    expect(isMarkupPercent('-1')).toBe(false);
    expect(() => withMarkup('5', '1.234')).toThrow(RangeError);
    expect(() => withMarkup('0.00000000001')).toThrow(RangeError);
    expect(() => withMarkup('abc')).toThrow(RangeError);
  });
});
