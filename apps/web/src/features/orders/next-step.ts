import type { OrderSummaryDto } from '@ordely/contracts';

export interface NextStep {
  title: string;
  note: string;
  /** Dinheiro parado: a mercadoria saiu e o pagamento não entrou. */
  warn?: boolean;
}

const DAY_MS = 86_400_000;

const age = (createdAt: string, now: Date) => {
  const days = Math.max(0, Math.floor((now.getTime() - Date.parse(createdAt)) / DAY_MS));
  return days === 0 ? 'pedido de hoje' : `pedido há ${days} ${days === 1 ? 'dia' : 'dias'}`;
};

/** O que falta fazer com o pedido, em palavras; o que dá para entregar vem antes de comprar. */
export function nextStep(
  order: Pick<
    OrderSummaryDto,
    | 'lifecycle'
    | 'units'
    | 'allocatedUnits'
    | 'deliveredUnits'
    | 'createdAt'
    | 'totalMinor'
    | 'paidMinor'
  >,
  now: Date,
): NextStep {
  if (order.lifecycle === 'cancelled') return { title: 'Cancelado', note: 'sem pendências' };
  if (order.lifecycle === 'draft') return { title: 'Confirmar', note: 'rascunho' };
  const deliverable = order.allocatedUnits - order.deliveredUnits;
  const toBuy = order.units - order.allocatedUnits;
  if (deliverable > 0) {
    return {
      title: `Entregar ${deliverable} un.`,
      note: toBuy > 0 ? `${toBuy} ainda a comprar` : age(order.createdAt, now),
    };
  }
  if (toBuy > 0) {
    return {
      title: `Comprar ${toBuy} un.`,
      note:
        order.deliveredUnits > 0
          ? `${order.deliveredUnits} já entregues`
          : age(order.createdAt, now),
    };
  }
  if (BigInt(order.totalMinor) > BigInt(order.paidMinor)) {
    return { title: 'Receber', note: age(order.createdAt, now), warn: true };
  }
  return { title: 'Concluído', note: 'pago e entregue' };
}

/** Os produtos do pedido numa linha: "iPhone 17, AirPods 4 × 2 e mais 1". */
export function itemsText(order: Pick<OrderSummaryDto, 'preview' | 'itemCount'>): string {
  const shown = order.preview
    .map((item) => (item.quantity > 1 ? `${item.name} × ${item.quantity}` : item.name))
    .join(', ');
  const rest = order.itemCount - order.preview.length;
  return rest > 0 ? `${shown} e mais ${rest}` : shown;
}
