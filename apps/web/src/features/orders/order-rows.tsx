import type { OrderSummaryDto } from '@ordely/contracts';
import { PhotoStack } from '@/components/ui/product-photo';
import { amountIn, balanceOf } from './labels';
import { itemsText, nextStep } from './next-step';

/**
 * Uma linha por pedido: o que foi pedido, o que fazer em seguida e quanto falta. A linha
 * inteira abre o pedido.
 */
export function OrderRows({
  orders,
  selected,
  onOpen,
}: {
  orders: OrderSummaryDto[];
  /** O pedido aberto ao lado. */
  selected: string | null;
  onOpen: (order: OrderSummaryDto) => void;
}) {
  const now = new Date();
  return (
    <ul aria-label="Pedidos" className="mt-1">
      {orders.map((order) => {
        const amount = amountIn(order.currency);
        const step = nextStep(order, now);
        const balance = balanceOf(order);
        const active = order.id === selected;
        return (
          <li key={order.id} className="border-b border-border last:border-b-0">
            <button
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => onOpen(order)}
              className={`-mx-2 grid w-[calc(100%+1rem)] grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-lg px-2 py-2.5 text-left -outline-offset-2 md:grid-cols-[4rem_minmax(0,1fr)_auto_8.5rem] ${
                active ? 'bg-accent-subtle' : 'hover:bg-surface-subtle'
              }`}
            >
              <span className="flex w-16">
                <PhotoStack products={order.preview} max={2} />
              </span>
              <span className="min-w-0">
                <span className="flex items-baseline gap-1.5">
                  <span className="truncate text-[15px] font-semibold md:text-[14px]">
                    {order.customer.name}
                  </span>
                  <span className="font-display shrink-0 text-[12px] font-bold text-accent-text">
                    #{order.number}
                  </span>
                </span>
                <span className="hidden truncate text-xs text-text-muted md:block">
                  {itemsText(order)}
                </span>
                <span
                  className={`block truncate text-xs md:hidden ${step.warn ? 'text-warning' : 'text-text-muted'}`}
                >
                  {step.title}
                </span>
              </span>
              <span className="hidden text-right md:block">
                <span
                  className={`block whitespace-nowrap text-[13px] font-semibold ${step.warn ? 'text-warning' : ''}`}
                >
                  {step.title}
                </span>
                <span className="block whitespace-nowrap text-xs text-text-muted">{step.note}</span>
              </span>
              <span className="text-right">
                <span className="font-display block whitespace-nowrap text-[14px] font-semibold">
                  {amount(order.totalMinor)}
                </span>
                <span
                  // Âmbar só para dinheiro parado (entregue e não pago, next-step.ts); um saldo
                  // de pedido que nem foi comprado é o normal do negócio.
                  className={`block whitespace-nowrap text-xs ${
                    step.warn ? 'text-warning' : balance > 0n ? 'text-text' : 'text-text-muted'
                  }`}
                >
                  {balance > 0n
                    ? `falta ${amount(balance)}`
                    : order.lifecycle === 'confirmed'
                      ? 'pago'
                      : order.lifecycle === 'draft'
                        ? 'rascunho'
                        : 'cancelado'}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
