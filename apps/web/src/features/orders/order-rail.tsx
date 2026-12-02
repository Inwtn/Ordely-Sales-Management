'use client';

import type { OrderDto } from '@ordely/contracts';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Actions } from '@/components/ui/actions';
import { Button } from '@/components/ui/button';
import { ProductPhoto } from '@/components/ui/product-photo';
import { ListSkeleton } from '@/components/ui/record-list';
import { orderResultKey, resultsApi } from '@/features/results/api';
import { profitFigure } from '@/features/results/profit';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { formatDate, formatPhone, formatShortDate } from '@/lib/format';
import { orderKey, ordersApi } from './api';
import { describeEvent } from './history';
import { balanceOf, paymentMethodLabels } from './labels';
import { useOrderActions } from './order-actions';
import { OrderFromSite } from './order-external';
import { stagesOf } from './order-stages';

const EVENTS = 4;

/** O pedido escolhido, ao lado da lista nas telas largas. */
export function OrderRail({ id, onClose }: { id: string; onClose: () => void }) {
  const order = useQuery({ queryKey: orderKey(id), queryFn: () => ordersApi.get(id) });
  return (
    <aside
      aria-label="Pedido selecionado"
      // Um filete separa o trilho da lista, como as seções das fichas: sem cartão (DESIGN §1).
      className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto border-l border-border-strong pl-6"
    >
      {order.data ? (
        <Rail key={id} order={order.data} onClose={onClose} />
      ) : order.error ? (
        <QueryState error={order.error} onRetry={() => order.refetch()} />
      ) : (
        <ListSkeleton />
      )}
    </aside>
  );
}

function Rail({ order, onClose }: { order: OrderDto; onClose: () => void }) {
  const { can } = useSession();
  const { actions, sheets, amount } = useOrderActions(order);
  const result = useQuery({
    queryKey: orderResultKey(order.id, order.version),
    queryFn: () => resultsApi.order(order.id),
    enabled: can('profit.read'),
  });
  const history = useQuery({
    queryKey: ['orders', 'history', order.id, order.version],
    queryFn: () => ordersApi.history(order.id),
  });
  const balance = balanceOf(order);
  const draft = order.lifecycle === 'draft';
  const cancelled = order.lifecycle === 'cancelled';
  const profit = result.data?.applies ? profitFigure(result.data) : null;
  const paid =
    order.totalMinor === '0'
      ? 0
      : Number((BigInt(order.paidMinor) * 100n) / BigInt(order.totalMinor));
  const phone = order.customer.whatsapp ?? order.customer.phone;

  return (
    <>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {/* O mesmo título da ficha, que ele abre; o cliente vem na linha de contexto. */}
          <h2 className="font-display truncate text-[22px] font-bold leading-7">
            <Link href={`/pedidos/${order.id}`} className="hover:text-accent-text">
              Pedido #{order.number}
            </Link>
          </h2>
          <p className="truncate text-[13px] text-text-muted">
            {[
              order.customer.name,
              formatShortDate(new Date(order.createdAt)),
              order.expectedDate
                ? `previsão ${formatShortDate(new Date(`${order.expectedDate}T12:00:00Z`))}`
                : null,
              phone ? formatPhone(phone) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fechar o pedido" onClick={onClose}>
          <X size={18} aria-hidden />
        </Button>
      </div>

      {order.lifecycle === 'cancelled' ? null : (
        <ol aria-label="Etapas do pedido" className="mt-4 mb-4 grid grid-cols-4 gap-1">
          {stagesOf(order, amount).map((stage) => (
            <li
              key={stage.title}
              aria-current={stage.current ? 'step' : undefined}
              className={`border-t-4 pt-1.5 text-[11.5px] leading-4 ${
                stage.current
                  ? 'border-accent font-semibold text-accent-text'
                  : 'border-border-strong text-text-muted'
              }`}
            >
              {stage.title}
              <span className="sr-only">: {stage.note}</span>
            </li>
          ))}
        </ol>
      )}
      <Actions actions={actions} />

      <div className="mt-4">
        <OrderFromSite order={order} amount={amount} />
      </div>

      <Block title="Itens">
        <ul>
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2">
              <ProductPhoto
                product={{
                  productId: item.productId,
                  name: item.productName,
                  photoVersion: item.photoVersion,
                }}
                size="lg"
              />
              <span className="min-w-0 flex-1">
                <Link
                  href={`/produtos/${item.productId}`}
                  className="line-clamp-2 font-semibold leading-5 hover:text-accent-text"
                >
                  {item.productName}
                </Link>
                <span className="block text-xs text-text-muted">
                  {item.quantity} × {amount(item.unitPriceMinor)}
                  {order.lifecycle === 'confirmed'
                    ? ` · ${item.allocatedQuantity} de ${item.quantity} comprado`
                    : ''}
                </span>
              </span>
              <span className="shrink-0 text-[13px] tabular-nums">
                {amount(item.subtotalMinor)}
              </span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Conta">
        {/* O mesmo número que abre a ficha (KeyFigures): um rascunho não deve nada ainda. */}
        <p className="font-display text-[28px] font-bold leading-9 text-accent-text">
          {amount(draft ? order.totalMinor : balance)}
        </p>
        <p className="text-[13px] text-text-muted">
          {draft
            ? 'no rascunho'
            : cancelled
              ? `cancelado · total de ${amount(order.totalMinor)}`
              : `a receber de ${amount(order.totalMinor)}`}
        </p>
        <progress
          aria-label={`${paid}% do pedido pago`}
          className="cycle-progress mt-2 mb-2"
          max={100}
          value={paid}
        />
        <dl className="text-[13px]">
          {order.payments.slice(-3).map((payment) => (
            <Line
              key={payment.id}
              label={`${payment.refundOfPaymentId ? 'Estorno' : 'Pagamento'} · ${paymentMethodLabels[payment.method]} · ${formatShortDate(new Date(payment.paidAt))}`}
              value={amount(payment.amountMinor)}
            />
          ))}
          {profit && profit.minor !== null ? (
            <Line
              label={`Lucro ${profit.kind}`}
              value={`${profit.kind === 'estimado' ? '≈ ' : ''}${amount(profit.minor)}`}
              strong
            />
          ) : null}
        </dl>
      </Block>

      {history.data ? (
        <Block title="Histórico">
          <ol className="text-[13px]">
            {[...history.data]
              .reverse()
              .slice(0, EVENTS)
              .map((event) => (
                <li key={event.id} className="flex gap-3 py-1.5">
                  <span className="w-14 shrink-0 text-text-muted">
                    {formatDate(new Date(event.occurredAt), new Date())}
                  </span>
                  <span className="min-w-0 break-words">
                    {describeEvent(event, order.currency)}
                  </span>
                </li>
              ))}
          </ol>
        </Block>
      ) : null}
      {sheets}
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 border-t border-border-strong">
      <h3 className="font-display flex min-h-12 items-center text-[16px] font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1 ${strong ? 'font-semibold' : ''}`}>
      <dt className={strong ? '' : 'text-text-muted'}>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );
}
