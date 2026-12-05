import { describe, expect, it } from 'vitest';
import { parseAwesomeQuotes, plausibleQuotes } from './market-quotes.js';

describe('parseAwesomeQuotes', () => {
  it('reads the selling price of commercial and tourism quotes', () => {
    const quotes = parseAwesomeQuotes({
      USDBRL: { code: 'USD', codein: 'BRL', bid: '5.6523', ask: '5.6539', timestamp: '1796325666' },
      USDBRLT: { code: 'USD', codein: 'BRLT', ask: '6.04958', timestamp: '1796325666' },
      PYGBRL: { code: 'PYG', codein: 'BRL', ask: '0.000913', timestamp: '1796300363' },
    });
    expect(quotes).toEqual([
      {
        currency: 'USD',
        quoteCurrency: 'BRL',
        kind: 'commercial',
        rate: '5.6539',
        quotedAt: new Date(1796325666 * 1000),
      },
      {
        currency: 'USD',
        quoteCurrency: 'BRL',
        kind: 'tourism',
        rate: '6.04958',
        quotedAt: new Date(1796325666 * 1000),
      },
      {
        currency: 'PYG',
        quoteCurrency: 'BRL',
        kind: 'commercial',
        rate: '0.000913',
        quotedAt: new Date(1796300363 * 1000),
      },
    ]);
  });

  it('skips anything that is not a positive quote with a time', () => {
    expect(
      parseAwesomeQuotes({
        A: { code: 'USD', codein: 'BRL', ask: '0', timestamp: '1' },
        B: { code: 'USD', codein: 'BRL', ask: '-5', timestamp: '1' },
        C: { code: 'USD', codein: 'BRL', ask: '5.1' },
        D: null,
        status: 404,
      }),
    ).toEqual([]);
    expect(parseAwesomeQuotes('erro')).toEqual([]);
  });
});

describe('plausibleQuotes', () => {
  const now = new Date('2026-12-05T15:00:00Z');
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60 * 1000);
  const stored = [
    {
      currency: 'USD',
      quoteCurrency: 'BRL',
      kind: 'commercial',
      rate: '5.65',
      quotedAt: hoursAgo(1),
    },
    {
      currency: 'ARS',
      quoteCurrency: 'BRL',
      kind: 'commercial',
      rate: '0.0060',
      quotedAt: hoursAgo(100),
    },
  ];
  const usd = (rate: string, quotedAt = now) =>
    ({ currency: 'USD', quoteCurrency: 'BRL', kind: 'commercial', rate, quotedAt }) as const;

  it('keeps normal moves and new pairs', () => {
    const fresh = [usd('5.90'), { ...usd('6.04'), kind: 'tourism' as const }];
    expect(plausibleQuotes(fresh, stored, now)).toEqual({ accepted: fresh, rejected: [] });
  });

  it('ignores a quote that doubles, halves, comes from the future or is older', () => {
    const odd = [usd('11.40'), usd('2.80'), usd('5.70', hoursAgo(-1)), usd('5.70', hoursAgo(2))];
    expect(plausibleQuotes(odd, stored, now)).toEqual({ accepted: [], rejected: odd });
  });

  it('accepts a big move once the stored quote is days old', () => {
    const devalued = { ...usd('0.0030'), currency: 'ARS' };
    expect(plausibleQuotes([devalued], stored, now).accepted).toEqual([devalued]);
  });
});
