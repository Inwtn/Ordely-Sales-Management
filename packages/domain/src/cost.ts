import type { CurrencyCode } from './currency.js';
import { parseExchangeRate } from './exchange-rate.js';
import { convert, money } from './money.js';

/**
 * Custo de `quantity` unidades na moeda base, com a taxa registrada na compra e um único
 * arredondamento (DOMAIN_MODEL §7).
 */
export function costInBase(input: {
  quantity: number;
  unitCostMinor: bigint;
  currency: CurrencyCode;
  baseCurrency: CurrencyCode;
  exchangeRate: string;
}): bigint {
  const total = money(input.unitCostMinor * BigInt(input.quantity), input.currency);
  return convert(total, input.baseCurrency, parseExchangeRate(input.exchangeRate)).amountMinor;
}
