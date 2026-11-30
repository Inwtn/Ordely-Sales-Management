import type { OrderDto } from '@ordely/contracts';
import { formatShortDate } from '@/lib/format';
import { balanceOf } from './labels';

/** Do pedido ao recebimento, com o que há em cada etapa; a destacada é a que pede ação. */
export function stagesOf(order: OrderDto, amount: (minor: string | bigint) => string) {
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const bought = order.items.reduce((sum, item) => sum + item.allocatedQuantity, 0);
  const delivered = order.items.reduce((sum, item) => sum + item.deliveredQuantity, 0);
  const balance = balanceOf(order);
  const draft = order.lifecycle === 'draft';
  // A primeira etapa incompleta; o que já foi comprado e não saiu pede entrega antes do resto.
  const now = draft ? 0 : bought > delivered ? 2 : bought < units ? 1 : balance > 0n ? 3 : -1;
  return [
    {
      title: 'Pedido',
      note: draft ? 'rascunho' : `registrado em ${formatShortDate(new Date(order.createdAt))}`,
    },
    { title: 'Compra', note: `${bought} de ${units} un.` },
    { title: 'Entrega', note: `${delivered} de ${units} un.` },
    {
      title: 'Recebimento',
      note: draft ? '–' : balance > 0n ? `falta ${amount(balance)}` : 'nada a receber',
    },
  ].map((stage, index) => ({ ...stage, current: index === now }));
}

export function OrderStages({
  order,
  amount,
}: {
  order: OrderDto;
  amount: (minor: string | bigint) => string;
}) {
  if (order.lifecycle === 'cancelled') return null;
  return (
    <ol
      aria-label="Etapas do pedido"
      className="flow mb-6 grid grid-cols-2 gap-1.5 lg:grid-cols-4 lg:gap-1"
    >
      {stagesOf(order, amount).map((stage) => (
        <li
          key={stage.title}
          aria-current={stage.current ? 'step' : undefined}
          className={`min-w-0 px-4 py-2 ${stage.current ? 'bg-accent text-on-accent' : 'bg-surface'}`}
        >
          <span className="block text-[13px] font-semibold">{stage.title}</span>
          <span className={`block truncate text-[12px] ${stage.current ? '' : 'text-text-muted'}`}>
            {stage.note}
          </span>
        </li>
      ))}
    </ol>
  );
}
