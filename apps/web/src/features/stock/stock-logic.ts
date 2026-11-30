import type { LeftoverDto, LeftoverListDto, ToDeliverDto } from '@ordely/contracts';

/** Um produto no estoque: o que sobra e o que espera entrega. */
export interface StockRow {
  productId: string;
  name: string;
  sku: string;
  /** Sobra + para entregar. */
  onHand: number;
  surplus: LeftoverDto | undefined;
  delivery: ToDeliverDto | undefined;
}

/** Junta as duas visões por produto; primeiro a sobra que resolve um pedido que está esperando. */
export function stockRows({ items, toDeliver }: LeftoverListDto): StockRow[] {
  const rows = new Map<string, StockRow>();
  const rowOf = ({ productId, name, sku }: LeftoverDto | ToDeliverDto) => {
    const row = rows.get(productId) ?? {
      productId,
      name,
      sku,
      onHand: 0,
      surplus: undefined,
      delivery: undefined,
    };
    rows.set(productId, row);
    return row;
  };
  for (const surplus of items) {
    const row = rowOf(surplus);
    row.surplus = surplus;
    row.onHand += surplus.available;
  }
  for (const delivery of toDeliver) {
    const row = rowOf(delivery);
    row.delivery = delivery;
    row.onHand += delivery.quantity;
  }
  const urgent = (row: StockRow) => Number((row.surplus?.pending ?? 0) > 0);
  return [...rows.values()].sort(
    (a, b) => urgent(b) - urgent(a) || a.name.localeCompare(b.name, 'pt-BR'),
  );
}

export type StockFilter = 'all' | 'surplus' | 'delivery';

export const STOCK_FILTERS: Record<StockFilter, (row: StockRow) => boolean> = {
  all: () => true,
  surplus: (row) => row.surplus !== undefined,
  delivery: (row) => row.delivery !== undefined,
};
