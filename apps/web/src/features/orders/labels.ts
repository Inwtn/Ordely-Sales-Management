import type { PaymentMethodDto } from '@ordely/contracts';
import { type CurrencyCode, isCurrencyCode, money } from '@ordely/domain';
import { formatMoney } from '@/lib/format';

export const paymentMethodLabels: Record<PaymentMethodDto, string> = {
  pix: 'Pix',
  cash: 'Dinheiro',
  card: 'Cartão',
  transfer: 'Transferência',
  other: 'Outro',
};

export const asCurrency = (code: string): CurrencyCode => (isCurrencyCode(code) ? code : 'BRL');

/** Valor que veio da API, em unidades mínimas, formatado na moeda do pedido. */
export const amountIn = (currency: string) => (minor: string | bigint) =>
  formatMoney(money(BigInt(minor), asCurrency(currency)));

export const balanceOf = (order: { lifecycle: string; totalMinor: string; paidMinor: string }) =>
  order.lifecycle === 'confirmed' ? BigInt(order.totalMinor) - BigInt(order.paidMinor) : 0n;

/** Adiantamento é o pagamento feito antes de qualquer entrega (PRODUCT §6.8). */
export function isAdvance(
  payment: { paidAt: string },
  deliveries: readonly { deliveredAt: string; revertedAt: string | null }[],
): boolean {
  return deliveries
    .filter((delivery) => !delivery.revertedAt)
    .every((delivery) => Date.parse(payment.paidAt) < Date.parse(delivery.deliveredAt));
}

/** Só o que a loja aceita, na ordem de sempre. */
export const acceptedMethods = (accepted: readonly PaymentMethodDto[]) =>
  (Object.entries(paymentMethodLabels) as [PaymentMethodDto, string][])
    .filter(([value]) => accepted.includes(value))
    .map(([value, label]) => ({ value, label }));
