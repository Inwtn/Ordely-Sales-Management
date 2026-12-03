import type { CurrencyRatesDto } from '@ordely/contracts';
import { describe, expect, it } from 'vitest';
import { rateStatus, sourceOptions } from './rates-logic';

const now = new Date('2026-12-03T20:00:00Z');
const quote = { rate: '5.6539', provider: 'awesomeapi', quotedAt: '2026-12-03T19:21:00Z' };

describe('sourceOptions', () => {
  it('offers tourism only where the source has it', () => {
    expect(sourceOptions('USD', 'BRL').map((option) => option.value)).toEqual([
      'manual',
      'commercial',
      'tourism',
    ]);
    expect(sourceOptions('CNY', 'BRL').map((option) => option.value)).toEqual([
      'manual',
      'commercial',
    ]);
    expect(sourceOptions('BRL', 'USD').map((option) => option.value)).toEqual(['manual']);
  });
});

describe('rateStatus', () => {
  const rates = (patch: Partial<CurrencyRatesDto>): CurrencyRatesDto => ({
    settings: {},
    suggested: {},
    quotes: {},
    ...patch,
  });

  it('shows the last rate used when nothing was chosen', () => {
    expect(rateStatus('USD', rates({ suggested: { USD: '5.5' } }), now)).toBe('última usada: 5,5');
    expect(rateStatus('USD', rates({}), now)).toBe('');
  });

  it('shows the quote, its time and the rate with the margin', () => {
    const settings = { USD: { source: 'commercial' as const, rate: null, markupPercent: '4' } };
    expect(
      rateStatus(
        'USD',
        rates({ settings, suggested: { USD: '5.880056' }, quotes: { USD: { commercial: quote } } }),
        now,
      ),
    ).toBe('5,6539 (hoje, 16:21) · com margem: 5,880056');
  });

  it('says when there is no quote yet', () => {
    const settings = { USD: { source: 'tourism' as const, rate: null, markupPercent: '0' } };
    expect(rateStatus('USD', rates({ settings, suggested: { USD: '5.5' } }), now)).toBe(
      'cotação indisponível · usando a última: 5,5',
    );
  });
});
