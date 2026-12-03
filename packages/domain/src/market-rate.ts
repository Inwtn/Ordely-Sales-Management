import type { CurrencyCode } from './currency.js';
import { divideRoundHalfAwayFromZero } from './rounding.js';

/**
 * De onde vem a taxa sugerida de uma moeda (PRODUCT §6.9): digitada pela loja ou a cotação do
 * dia, comercial ou turismo, que se atualiza sozinha.
 */
export const RATE_SOURCES = ['manual', 'commercial', 'tourism'] as const;
export type RateSource = (typeof RATE_SOURCES)[number];
export type QuoteKind = Exclude<RateSource, 'manual'>;
export const QUOTE_KINDS = ['commercial', 'tourism'] as const satisfies readonly QuoteKind[];

/** Cotações que a fonte oferece, por moeda base. Turismo só existe para dólar e euro. */
const QUOTED: Partial<Record<CurrencyCode, Partial<Record<CurrencyCode, readonly QuoteKind[]>>>> = {
  BRL: {
    USD: ['commercial', 'tourism'],
    EUR: ['commercial', 'tourism'],
    ARS: ['commercial'],
    CNY: ['commercial'],
    PYG: ['commercial'],
  },
};

export function quoteKindsFor(currency: CurrencyCode, base: CurrencyCode): readonly QuoteKind[] {
  return QUOTED[base]?.[currency] ?? [];
}

/** Sem escolha da loja, vale a cotação comercial; sem cotação para a moeda, a taxa digitada. */
export function defaultRateSource(currency: CurrencyCode, base: CurrencyCode): RateSource {
  return quoteKindsFor(currency, base).includes('commercial') ? 'commercial' : 'manual';
}

/** Uma cotação guardada vale por meia hora; depois a próxima leitura busca outra. */
export const QUOTE_MAX_AGE_MS = 30 * 60 * 1000;

export function isQuoteStale(fetchedAt: Date | null | undefined, now: Date): boolean {
  return !fetchedAt || now.getTime() - fetchedAt.getTime() >= QUOTE_MAX_AGE_MS;
}

const RATE_SCALE = 10;
const DECIMAL = /^\d+(\.\d+)?$/;
const MARKUP = /^\d{1,3}(\.\d{1,2})?$/;

function parts(text: string): { units: bigint; scale: number } {
  if (!DECIMAL.test(text)) throw new RangeError(`Invalid decimal: "${text}"`);
  const [whole = '0', fraction = ''] = text.split('.');
  return { units: BigInt(whole + fraction), scale: fraction.length };
}

function format(units: bigint): string {
  const digits = units.toString().padStart(RATE_SCALE + 1, '0');
  const whole = digits.slice(0, -RATE_SCALE);
  const fraction = digits.slice(-RATE_SCALE).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

/** Margem válida: de 0 a 100%, com até duas casas. */
export function isMarkupPercent(text: string): boolean {
  return MARKUP.test(text) && Number(text) <= 100;
}

/**
 * Cotação acrescida da margem da loja (spread, IOF), com até 10 casas e um único
 * arredondamento, sem ponto flutuante. Aceita a cotação com mais casas que a fonte envie.
 */
export function withMarkup(quote: string, markupPercent = '0'): string {
  if (!isMarkupPercent(markupPercent)) throw new RangeError(`Invalid markup: "${markupPercent}"`);
  const rate = parts(quote);
  const markup = parts(markupPercent);
  const hundred = 10n ** BigInt(markup.scale + 2);
  const numerator = rate.units * (hundred + markup.units) * 10n ** BigInt(RATE_SCALE);
  const denominator = 10n ** BigInt(rate.scale) * hundred;
  const units = divideRoundHalfAwayFromZero(numerator, denominator);
  if (units === 0n) throw new RangeError(`Quote too small: "${quote}"`);
  return format(units);
}
