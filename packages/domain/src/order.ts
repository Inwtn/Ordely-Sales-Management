import { divideRoundHalfAwayFromZero } from './rounding.js';

export type Discount =
  | { readonly type: 'amount'; readonly amountMinor: bigint }
  | { readonly type: 'percent'; readonly basisPoints: number };

export interface PricedItem {
  readonly quantity: number;
  readonly unitPriceMinor: bigint;
}

export interface OrderTotals {
  readonly subtotalMinor: bigint;
  readonly discountMinor: bigint;
  readonly totalMinor: bigint;
}

export const itemSubtotal = ({ quantity, unitPriceMinor }: PricedItem): bigint =>
  unitPriceMinor * BigInt(quantity);

/**
 * Totais do pedido (PRODUCT §6.4). O percentual vira valor aqui, arredondado meio para cima,
 * e é o valor que fica guardado. Devolve `null` quando o desconto passa do subtotal.
 */
export function orderTotals(
  items: readonly PricedItem[],
  discount: Discount | null = null,
): OrderTotals | null {
  const subtotalMinor = items.reduce((sum, item) => sum + itemSubtotal(item), 0n);
  const discountMinor =
    discount === null
      ? 0n
      : discount.type === 'amount'
        ? discount.amountMinor
        : divideRoundHalfAwayFromZero(subtotalMinor * BigInt(discount.basisPoints), 10_000n);
  if (discountMinor < 0n || discountMinor > subtotalMinor) return null;
  return { subtotalMinor, discountMinor, totalMinor: subtotalMinor - discountMinor };
}

/** Tempo em que um pagamento digitado errado ainda pode ser excluído (PRODUCT §6.8). */
export const PAYMENT_DELETION_WINDOW_MS = 10 * 60 * 1000;

export const canStillDeletePayment = (recordedAt: Date, now: Date): boolean =>
  now.getTime() - recordedAt.getTime() <= PAYMENT_DELETION_WINDOW_MS;
