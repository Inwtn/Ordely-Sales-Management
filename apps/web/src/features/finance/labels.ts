import type { FinanceEntryDto } from '@ordely/contracts';
import { paymentMethodLabels } from '@/features/orders/labels';

export const ENTRY_LABELS: Record<FinanceEntryDto['kind'], string> = {
  payment: 'Pagamento',
  refund: 'Estorno',
  purchase: 'Compra',
  expense: 'Despesa',
};

/** O que identifica o movimento além do título: forma e pedido, ou lista e quantidade. */
export function entryDetail(entry: FinanceEntryDto): string {
  if (entry.kind === 'payment' || entry.kind === 'refund') {
    const parts = [`Pedido #${entry.orderNumber}`];
    if (entry.method) parts.push(paymentMethodLabels[entry.method]);
    if (entry.cancelledOrder) parts.push('cancelado');
    return parts.join(' · ');
  }
  if (entry.kind === 'purchase') {
    return `${entry.quantity} un. · ${entry.cycleName ?? 'compra avulsa'}`;
  }
  return entry.cycleName ?? 'despesa geral';
}

export type FinanceFilter = 'all' | 'in' | 'out';

export const FILTERS: Record<FinanceFilter, (entry: FinanceEntryDto) => boolean> = {
  all: () => true,
  in: (entry) => entry.kind === 'payment' || entry.kind === 'refund',
  out: (entry) => entry.kind === 'purchase' || entry.kind === 'expense',
};
