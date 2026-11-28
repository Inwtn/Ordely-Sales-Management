const RATE_PATTERN = /^\d+(\.\d{1,10})?$/;

/** Taxa decimal exata: valor = units / 10^scale. Nunca usa ponto flutuante. */
export interface ExchangeRate {
  readonly units: bigint;
  readonly scale: number;
}

export function parseExchangeRate(text: string): ExchangeRate {
  if (!RATE_PATTERN.test(text)) throw new RangeError(`Invalid exchange rate: "${text}"`);
  const [whole = '0', fraction = ''] = text.split('.');
  const units = BigInt(whole + fraction);
  if (units === 0n) throw new RangeError('Exchange rate must be positive');
  return { units, scale: fraction.length };
}

export const IDENTITY_RATE: ExchangeRate = { units: 1n, scale: 0 };
