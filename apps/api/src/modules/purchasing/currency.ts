import type { Transaction } from '../orders/transaction.js';
import { ValidationFailed } from '../../infrastructure/zod.pipe.js';

export async function baseCurrencyOf(tx: Pick<Transaction, 'organization'>): Promise<string> {
  const { baseCurrency } = await tx.organization.findFirstOrThrow({
    select: { baseCurrency: true },
  });
  return baseCurrency;
}

/** Na moeda base a taxa é sempre 1; nas demais, a pessoa informa a do momento da compra. */
export function resolveRate(currency: string, base: string, rate: string | undefined): string {
  if (currency === base) return '1';
  if (rate) return rate;
  throw new ValidationFailed([{ path: 'exchangeRate', message: 'Informe a taxa de câmbio.' }]);
}

/** A taxa mais recente de cada moeda, como sugestão para a próxima compra. */
export async function suggestedRates(
  tx: Pick<Transaction, 'purchaseLine'>,
): Promise<Record<string, string>> {
  const latest = await tx.purchaseLine.findMany({
    distinct: ['currency'],
    orderBy: [{ currency: 'asc' }, { purchasedAt: 'desc' }],
    select: { currency: true, exchangeRate: true },
  });
  return Object.fromEntries(latest.map((line) => [line.currency, line.exchangeRate.toFixed()]));
}

/** Itens de pedidos confirmados com demanda fora de qualquer lista aberta. */
export const freeDemand = () => ({
  order: { lifecycle: 'confirmed' as const },
  OR: [{ purchaseCycleId: null }, { cycle: { status: 'closed' as const } }],
});
