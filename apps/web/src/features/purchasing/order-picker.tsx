import type { ProposalDto } from '@ordely/contracts';

type Order = ProposalDto['orders'][number];

/** Pedidos com demanda livre, cada um com o que espera. */
export function OrderPicker({
  orders,
  excluded,
  onToggle,
}: {
  orders: readonly Order[];
  excluded: ReadonlySet<string>;
  onToggle: (orderId: string) => void;
}) {
  return (
    <ul className="divide-y divide-border">
      {orders.map((order) => (
        <li key={order.orderId}>
          <label className="flex min-h-14 cursor-pointer items-start gap-3 py-2">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[var(--accent-text)]"
              checked={!excluded.has(order.orderId)}
              onChange={() => onToggle(order.orderId)}
            />
            <span className="min-w-0">
              <span className="block font-semibold">
                {order.customerName} #{order.orderNumber}
              </span>
              <span className="block text-xs text-text-muted">
                {order.items.map((item) => `${item.pending}x ${item.productName}`).join(', ')}
              </span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

export const toggled = (set: ReadonlySet<string>, value: string): Set<string> => {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
};
