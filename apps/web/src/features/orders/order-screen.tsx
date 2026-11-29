'use client';

import type { OrderDto, OrderItemDto, PaymentDto } from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Panel as Block, Summary } from '@/components/page-header';
import { Button, buttonClass } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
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
  const { organization, can } = useSession();
  const selling = can('sales.write');
  const delivering = can('delivery.write');
  // Liberar unidades e usar sobra mexem no estoque do pedido.
  const handlingStock = delivering || can('purchasing');
  const [panel, setPanel] = useState<Panel>(null);
  const ask = useConfirm();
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
    delivering &&
    order.lifecycle === 'confirmed' &&
    order.items.some((item) => waitingDelivery(item) > 0);
  const leftovers = order.items.reduce((sum, item) => sum + item.leftoverAvailable, 0);

  return (
    <>
      <Summary
        title={order.customer.name}
        back={{ href: '/pedidos', label: 'Pedidos' }}
        description={<span className="font-mono">Pedido #{order.number}</span>}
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
        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 lg:flex-row lg:items-center lg:justify-between">
          <p className="flex flex-wrap items-center gap-2">
            <FulfillmentIndicator status={order.fulfillmentStatus} />
            <FinancialIndicator status={order.financialStatus} />
          </p>
          {/* Uma única ação primária: confirmar o rascunho, entregar ou receber. */}
          {/* No celular, duas colunas: a primeira ação ocupa a linha inteira. */}
          <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap [&>:first-child]:col-span-2">
            {draft && selling ? (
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
            {balance > 0n && selling ? (
              <Button
                variant={deliverable ? 'secondary' : 'primary'}
                onClick={() => setPanel('payment')}
              >
                Registrar pagamento
              </Button>
            ) : null}
            <Button onClick={() => setPanel('share')}>Enviar resumo</Button>
            {cancelled || !selling ? null : (
              <>
                <Link href={`/pedidos/${order.id}/editar`} className={buttonClass()}>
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

      {leftovers > 0 && handlingStock ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-accent-subtle px-4 py-3">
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

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <Block title="Itens">
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="flex min-h-16 items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[15px] font-semibold leading-5 md:text-[14px]">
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
                    {waitingDelivery(item) > 0 && handlingStock ? (
                      <Button
                        size="sm"
                        className="mt-2"
                        aria-label={`Liberar unidades de ${item.productName}`}
                        onClick={() => setPanel({ release: item })}
                      >
                        Liberar unidades
                      </Button>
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
          </Block>
          <Deliveries
            deliveries={order.deliveries}
            pending={revert.isPending}
            editable={delivering}
            onRevert={async (deliveryId) => {
              const sure = await ask({
                title: 'Desfazer esta entrega?',
                text: 'As unidades voltam a ficar prontas para entregar.',
                confirm: 'Desfazer entrega',
              });
              if (sure) revert.mutate(deliveryId);
            }}
          />
          {order.notes ? (
            <Block title="Observações">
              <p className="whitespace-pre-wrap">{order.notes}</p>
            </Block>
          ) : null}
          {order.cancellationReason ? (
            <Block title="Motivo do cancelamento">
              <p>{order.cancellationReason}</p>
            </Block>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Block title="Pagamentos">
            {order.discountMinor !== '0' ? (
              <dl className="space-y-1 border-b border-border pb-2 text-[13px]">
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
                    editable={selling}
                    amount={amount}
                    onRefund={() => setPanel({ refund: payment })}
                    onDelete={async () => {
                      const sure = await ask({
                        title: 'Excluir este pagamento?',
                        text: 'Use só para um pagamento digitado por engano.',
                        confirm: 'Excluir pagamento',
                      });
                      if (sure) remove.mutate(payment.id);
                    }}
                  />
                ))}
              </ul>
            ) : (
              <p className="py-1 text-[13px] text-text-muted">Nenhum pagamento registrado.</p>
            )}
          </Block>
          {can('cost.read') ? <OrderResultSection order={order} /> : null}
        </div>

        <History order={order} />
      </div>

      {panel === 'payment' ? <PaymentSheet order={order} onClose={close} onSaved={apply} /> : null}
      {panel === 'cancel' ? <CancelSheet order={order} onClose={close} onSaved={apply} /> : null}
      {panel === 'share' ? (
        <ShareSheet
          title="Enviar resumo"
          text={orderSummaryText(order, organization)}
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
  editable,
  amount,
  onRefund,
  onDelete,
}: {
  payment: PaymentDto;
  advance: boolean;
  editable: boolean;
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
      {editable && (deletable || payment.refundableMinor !== '0') ? (
        <div className="mt-1 flex justify-end gap-1">
          {payment.refundableMinor !== '0' ? (
            <Button size="sm" onClick={onRefund}>
              Estornar
            </Button>
          ) : null}
          {deletable ? (
            <Button size="sm" variant="danger" onClick={onDelete}>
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
    <Block title="Histórico" className="lg:col-start-1">
      {history.data ? (
        <ol className="divide-y divide-border">
          {[...history.data].reverse().map((event) => (
            <li key={event.id} className="flex gap-3 py-2.5 text-[13px]">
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
    </Block>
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
