import { describe, expect, it } from 'vitest';
import { parseAwesomeQuotes } from './market-quotes.js';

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
