import { Tile } from '@/components/ui/tile';
import type { OrderView } from './selectors';

/** Mesmo código da lista de compras: o número laranja é o que ainda falta comprar. */
export function OrderTile({ view }: { view: OrderView }) {
  const missing = view.items.reduce(
    (total, item) => total + item.quantity - item.allocatedQuantity,
    0,
  );
  if (view.fulfillment === 'draft') {
    return <Tile state="draft" count={missing} label="Rascunho" />;
  }
  return missing === 0 ? (
    <Tile state="done" count={0} label="Tudo comprado" />
  ) : (
    <Tile state="pending" count={missing} label={`Faltam ${missing} unidades`} />
  );
}
