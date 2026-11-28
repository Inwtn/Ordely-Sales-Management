'use client';

import type { OrderDto, OrderItemDto, PaymentDto } from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ListSkeleton } from '@/components/ui/record-list';
import { FinancialIndicator, FulfillmentIndicator } from '@/components/ui/status-indicator';
import { useToast } from '@/components/ui/toast';
import { Units } from '@/components/ui/units';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { OrderResultSection } from '@/features/results/order-result';
import { formatDate, formatShortDate } from '@/lib/format';
import { ORDERS_KEY, orderKey, ordersApi } from './api';
import { Deliveries, DeliverySheet, ReleaseSheet, waitingDelivery } from './delivery';
import { describeEvent } from './history';
import { amountIn, balanceOf, isAdvance, paymentMethodLabels } from './labels';
import { CancelSheet, PaymentSheet, RefundSheet } from './payment-sheets';
import { orderSummaryText } from './share';
import { ShareSheet } from './share-sheet';

type Panel =
  | 'payment'
  | 'share'
  | 'cancel'
  | 'delivery'
  | { refund: PaymentDto }
  | { release: OrderItemDto }
  | null;

const linkButton =
  'inline-flex h-11 items-center justify-center rounded-sm border border-border-strong bg-surface px-3 text-[15px] text-text hover:bg-surface-subtle md:h-8 md:text-[13px]';

export function OrderScreen({ id }: { id: string }) {
  const order = useQuery({ queryKey: orderKey(id), queryFn: () => ordersApi.get(id) });
  if (order.data) return <OrderView order={order.data} />;
  return order.error ? (
    <QueryState error={order.error} onRetry={() => order.refetch()} />
  ) : (
    <ListSkeleton />
  );
}

function OrderView({ order }: { order: OrderDto }) {
  const queryClient = useQueryClient();
  const notify = useToast();
  const { organization } = useSession();
  const [panel, setPanel] = useState<Panel>(null);
  const close = () => setPanel(null);
  const amount = amountIn(order.currency);

  const apply = (saved: OrderDto, message: string) => {
    queryClient.setQueryData(orderKey(saved.id), saved);
    void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
    // Entregas, liberações e cancelamentos mudam a lista de compras e as sobras.
    void queryClient.invalidateQueries({ queryKey: ['purchasing'] });
    notify(message);
    close();
  };
  const confirm = useMutation({
    mutationFn: () => ordersApi.confirm(order.id),
    onSuccess: (saved) => apply(saved, 'Pedido confirmado.'),
    onError: (error) => notify(error.message),
  });
  const remove = useMutation({
    mutationFn: (paymentId: string) => ordersApi.removePayment(order.id, paymentId),
    onSuccess: (saved) => apply(saved, 'Pagamento excluído.'),
    onError: (error) => notify(error.message),
  });

  const useLeftovers = useMutation({
    mutationFn: () => ordersApi.useLeftovers(order.id),
    onSuccess: (saved) => apply(saved, 'Sobra usada neste pedido.'),
    onError: (error) => notify(error.message),
  });
  const revert = useMutation({
    mutationFn: (deliveryId: string) => ordersApi.revertDelivery(order.id, deliveryId),
    onSuccess: (saved) => apply(saved, 'Entrega desfeita.'),
    onError: (error) => notify(error.message),
  });

  const draft = order.lifecycle === 'draft';
  const cancelled = order.lifecycle === 'cancelled';
  const balance = balanceOf(order);
  const anyDelivered = order.items.some((item) => item.deliveredQuantity > 0);
  const deliverable =
    order.lifecycle === 'confirmed' && order.items.some((item) => waitingDelivery(item) > 0);
  const leftovers = order.items.reduce((sum, item) => sum + item.leftoverAvailable, 0);

  return (
    <>
      <Summary
        title={order.customer.name}
        aside={
          <Link href="/pedidos" className="inline-flex h-7 items-center gap-1 font-mono">
            <ArrowLeft size={14} aria-hidden /> #{order.number}
          </Link>
        }
        figure={amount(draft ? order.totalMinor : balance)}
        caption={draft ? 'no rascunho' : cancelled ? 'cancelado' : 'a receber'}
        stats={[
          { label: 'Total', value: amount(order.totalMinor) },
          { label: 'Pago', value: amount(order.paidMinor) },
          {
            label: 'Previsão',
            value: order.expectedDate
              ? formatShortDate(new Date(`${order.expectedDate}T12:00:00Z`))
              : '–',
          },
        ]}
      >
        <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3 md:flex-row md:items-center md:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <FulfillmentIndicator status={order.fulfillmentStatus} />
            <FinancialIndicator status={order.financialStatus} />
          </p>
          {/* Uma única ação primária: confirmar o rascunho, entregar ou receber. */}
          <div className="flex flex-wrap gap-2">
            {draft ? (
              <Button
                variant="primary"
                disabled={confirm.isPending}
                onClick={() => confirm.mutate()}
              >
                Confirmar pedido
              </Button>
            ) : null}
            {deliverable ? (
              <Button variant="primary" onClick={() => setPanel('delivery')}>
                Confirmar entrega
              </Button>
            ) : null}
            {balance > 0n ? (
              <Button
                variant={deliverable ? 'secondary' : 'primary'}
                onClick={() => setPanel('payment')}
              >
                Registrar pagamento
              </Button>
            ) : null}
            <Button onClick={() => setPanel('share')}>Enviar resumo</Button>
            {cancelled ? null : (
              <>
                <Link href={`/pedidos/${order.id}/editar`} className={linkButton}>
                  Editar
                </Link>
                {anyDelivered ? null : (
                  <Button variant="ghost" onClick={() => setPanel('cancel')}>
                    Cancelar pedido
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </Summary>

      {leftovers > 0 ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-accent-subtle px-3 py-2">
          <p>
            {leftovers === 1
              ? 'Há 1 unidade de sobra que serve a este pedido.'
              : `Há ${leftovers} unidades de sobra que servem a este pedido.`}
          </p>
          <Button disabled={useLeftovers.isPending} onClick={() => useLeftovers.mutate()}>
            Usar sobra
          </Button>
        </div>
      ) : null}

      <div className="grid items-start gap-x-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col gap-3">
          <section aria-label="Itens">
            <h2 className="py-1.5 text-xs font-bold text-text-muted md:px-1">Itens</h2>
            <ul className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
              {order.items.map((item) => (
                <li key={item.id} className="flex min-h-14 items-center gap-3 px-4 py-2 md:px-3">
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[15px] font-semibold leading-5 md:text-[13px]">
                      {item.productName}
                    </span>
                    <span className="block font-mono text-xs text-text-muted">
                      {item.quantity} × {amount(item.unitPriceMinor)} · {item.sku}
                    </span>
                    {item.deliveredQuantity > 0 ? (
                      <span className="block text-xs text-text-muted">
                        {item.deliveredQuantity} de {item.quantity}{' '}
                        {item.deliveredQuantity === 1 ? 'entregue' : 'entregues'}
                      </span>
                    ) : null}
                    {waitingDelivery(item) > 0 ? (
                      <button
                        type="button"
                        className="min-h-8 text-left text-xs text-accent-text underline"
                        onClick={() => setPanel({ release: item })}
                      >
                        Liberar unidades de {item.productName}
                      </button>
                    ) : null}
                  </span>
                  {order.lifecycle === 'confirmed' ? (
                    <Units
                      label="Unidades compradas"
                      filled={item.allocatedQuantity}
                      total={item.quantity}
                    />
                  ) : null}
                  <span className="shrink-0 text-right font-mono text-[13px]">
                    {amount(item.subtotalMinor)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <Deliveries
            deliveries={order.deliveries}
            pending={revert.isPending}
            onRevert={(deliveryId) => {
              if (window.confirm('Desfazer esta entrega?')) revert.mutate(deliveryId);
            }}
          />
          {order.notes ? (
            <section className="md:px-1">
              <h2 className="mb-1 text-xs font-bold text-text-muted">Observações</h2>
              <p className="whitespace-pre-wrap">{order.notes}</p>
            </section>
          ) : null}
          {order.cancellationReason ? (
            <section className="md:px-1">
              <h2 className="mb-1 text-xs font-bold text-text-muted">Motivo do cancelamento</h2>
              <p>{order.cancellationReason}</p>
            </section>
          ) : null}
        </div>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <section aria-label="Pagamentos" className="mt-3 min-w-0 lg:mt-0">
            <h2 className="py-1.5 text-xs font-bold text-text-muted md:px-1">Pagamentos</h2>
            <div className="-mx-4 border-y border-border bg-surface px-4 md:mx-0 md:rounded-md md:border md:px-3">
              {order.discountMinor !== '0' ? (
                <dl className="space-y-1 border-b border-border py-2 text-[13px]">
                  <Line label="Subtotal" value={amount(order.subtotalMinor)} />
                  <Line label="Desconto" value={`− ${amount(order.discountMinor)}`} />
                </dl>
              ) : null}
              {order.payments.length > 0 ? (
                <ul className="divide-y divide-border text-[13px]">
                  {order.payments.map((payment) => (
                    <PaymentRow
                      key={payment.id}
                      payment={payment}
                      advance={isAdvance(payment, order.deliveries)}
                      amount={amount}
                      onRefund={() => setPanel({ refund: payment })}
                      onDelete={() => {
                        if (window.confirm('Excluir este pagamento digitado por engano?')) {
                          remove.mutate(payment.id);
                        }
                      }}
                    />
                  ))}
                </ul>
              ) : (
                <p className="py-3 text-[13px] text-text-muted">Nenhum pagamento registrado.</p>
              )}
            </div>
          </section>
          <OrderResultSection order={order} />
        </div>

        <History order={order} />
      </div>

      {panel === 'payment' ? <PaymentSheet order={order} onClose={close} onSaved={apply} /> : null}
      {panel === 'cancel' ? <CancelSheet order={order} onClose={close} onSaved={apply} /> : null}
      {panel === 'share' ? (
        <ShareSheet
          title="Enviar resumo"
          text={orderSummaryText(order, organization.name)}
          phone={order.customer.whatsapp ?? order.customer.phone}
          onClose={close}
        />
      ) : null}
      {panel === 'delivery' ? (
        <DeliverySheet order={order} onClose={close} onSaved={apply} />
      ) : null}
      {panel && typeof panel === 'object' && 'refund' in panel ? (
        <RefundSheet order={order} payment={panel.refund} onClose={close} onSaved={apply} />
      ) : null}
      {panel && typeof panel === 'object' && 'release' in panel ? (
        <ReleaseSheet order={order} item={panel.release} onClose={close} onSaved={apply} />
      ) : null}
    </>
  );
}

function PaymentRow({
  payment,
  advance,
  amount,
  onRefund,
  onDelete,
}: {
  payment: PaymentDto;
  advance: boolean;
  amount: (minor: string) => string;
  onRefund: () => void;
  onDelete: () => void;
}) {
  // O prazo é conferido de novo pelo servidor.
  const [openedAt] = useState(() => Date.now());
  const deletable =
    payment.deletableUntil !== null && Date.parse(payment.deletableUntil) > openedAt;
  const refund = payment.refundOfPaymentId !== null;
  return (
    <li className="py-2">
      <div className="flex justify-between gap-3">
        <span>
          {refund ? 'Estorno' : advance ? 'Adiantamento' : 'Pagamento'}
          <span className="block text-xs text-text-muted">
            {paymentMethodLabels[payment.method]} ·{' '}
            {formatDate(new Date(payment.paidAt), new Date())}
            {payment.notes ? ` · ${payment.notes}` : ''}
          </span>
        </span>
        <span className={`font-mono text-xs ${refund ? 'text-danger' : ''}`}>
          {amount(payment.amountMinor)}
        </span>
      </div>
      {deletable || payment.refundableMinor !== '0' ? (
        <div className="flex justify-end gap-1">
          {payment.refundableMinor !== '0' ? (
            <Button variant="ghost" onClick={onRefund}>
              Estornar
            </Button>
          ) : null}
          {deletable ? (
            <Button variant="ghost" onClick={onDelete}>
              Excluir
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function History({ order }: { order: OrderDto }) {
  const history = useQuery({
    // A versão na chave relê o histórico quando o pedido muda.
    queryKey: ['orders', 'history', order.id, order.version],
    queryFn: () => ordersApi.history(order.id),
  });
  return (
    <section className="mt-3 min-w-0 lg:col-start-1 md:px-1">
      <h2 className="mb-1 text-xs font-bold text-text-muted">Histórico</h2>
      {history.data ? (
        <ol>
          {[...history.data].reverse().map((event) => (
            <li key={event.id} className="flex gap-3 border-b border-border py-2 text-[13px]">
              <span className="w-20 shrink-0 text-text-muted">
                {formatDate(new Date(event.occurredAt), new Date())}
              </span>
              <span>
                {describeEvent(event, order.currency)}
                {event.actorName ? (
                  <span className="block text-xs text-text-muted">{event.actorName}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <QueryState error={history.error} onRetry={() => history.refetch()} />
      )}
    </section>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-text-muted">{label}</dt>
      <dd className="font-mono text-xs">{value}</dd>
    </div>
  );
}
