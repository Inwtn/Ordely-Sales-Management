'use client';

import { money } from '@ordely/domain';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Field, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Sheet } from '@/components/ui/sheet';
import { FinancialIndicator, FulfillmentIndicator } from '@/components/ui/status-indicator';
import { Tile } from '@/components/ui/tile';
import { Units } from '@/components/ui/units';
import { formatDate, formatMoney, formatShortDate } from '@/lib/format';
import { type PaymentMethod, paymentMethodLabels } from '@/prototype/model';
import { PROTOTYPE_NOW } from '@/prototype/seed';
import { type OrderView, orderView } from '@/prototype/selectors';
import { usePrototype } from '@/prototype/store-provider';

const brl = (minor: bigint) => formatMoney(money(minor, 'BRL'));

type Panel = 'delivery' | 'payment' | 'share' | null;

export default function OrderPrototypePage() {
  const { id } = useParams<{ id: string }>();
  const { state } = usePrototype();
  const [panel, setPanel] = useState<Panel>(null);
  const order = state.orders.find((o) => o.id === decodeURIComponent(id));

  if (!order) {
    return (
      <EmptyState>
        Pedido não encontrado. Os dados do protótipo são restaurados ao recarregar.{' '}
        <Link href="/prototipo/pedidos" className="text-accent-text">
          Ver pedidos
        </Link>
      </EmptyState>
    );
  }

  const view = orderView(state, order);
  const confirmed = order.lifecycle === 'confirmed';
  const deliverable = view.items.some((item) => item.allocatedQuantity > item.deliveredQuantity);
  const owes = confirmed && view.balanceMinor > 0n;
  const close = () => setPanel(null);
  // Uma única ação primária: entregar quando há o que entregar, senão receber.
  const primary = deliverable ? 'delivery' : owes ? 'payment' : 'share';

  return (
    <>
      <Summary
        title={view.customerName}
        aside={
          <Link href="/prototipo/pedidos" className="inline-flex h-7 items-center gap-1 font-mono">
            <ArrowLeft size={14} aria-hidden /> #{order.number}
          </Link>
        }
        figure={brl(confirmed ? view.balanceMinor : 0n)}
        caption="a receber"
        stats={[
          { label: 'Total', value: brl(view.totalMinor) },
          { label: 'Pago', value: brl(view.paidMinor) },
          {
            label: 'Previsão',
            value: order.expectedDate
              ? formatShortDate(new Date(`${order.expectedDate}T12:00:00Z`))
              : '—',
          },
        ]}
      >
        <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3 md:flex-row md:items-center md:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <FulfillmentIndicator status={view.fulfillment} />
            <FinancialIndicator status={view.financial} />
          </p>
          <div className="flex flex-wrap gap-2">
            {deliverable ? (
              <Button
                variant={primary === 'delivery' ? 'primary' : 'secondary'}
                onClick={() => setPanel('delivery')}
              >
                Confirmar entrega
              </Button>
            ) : null}
            {owes ? (
              <Button
                variant={primary === 'payment' ? 'primary' : 'secondary'}
                onClick={() => setPanel('payment')}
              >
                Registrar pagamento
              </Button>
            ) : null}
            <Button onClick={() => setPanel('share')}>Enviar resumo</Button>
          </div>
        </div>
      </Summary>

      <div className="grid items-start gap-x-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col gap-3">
          <section aria-label="Itens">
            <h2 className="py-1.5 text-xs font-bold text-text-muted md:px-1">Itens</h2>
            <ul className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
              {view.items.map((item) => {
                const missing = item.quantity - item.allocatedQuantity;
                return (
                  <li key={item.id} className="flex min-h-14 items-center gap-3 px-4 py-2 md:px-3">
                    <Tile
                      state={missing === 0 ? 'done' : 'pending'}
                      count={missing}
                      label={missing === 0 ? 'Comprado' : `Faltam ${missing}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[15px] font-semibold leading-5 md:text-[13px]">
                        {item.productName}
                      </span>
                      <span className="block font-mono text-xs text-text-muted">
                        {item.quantity} × {brl(item.unitPriceMinor)}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1 xl:flex-row xl:items-center xl:gap-6">
                      <Units
                        label="Unidades compradas"
                        filled={item.allocatedQuantity}
                        total={item.quantity}
                      />
                      <span className="text-xs text-text-muted xl:w-28 xl:text-right">
                        entregue{' '}
                        <span className="font-mono text-text">
                          {item.deliveredQuantity}/{item.quantity}
                        </span>
                      </span>
                      <span className="hidden w-28 text-right font-mono text-xs xl:block">
                        {brl(item.subtotalMinor)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {order.notes ? (
            <section className="md:px-1">
              <h2 className="mb-1 text-xs font-bold text-text-muted">Observações</h2>
              <p className="whitespace-pre-wrap">{order.notes}</p>
            </section>
          ) : null}
        </div>

        <section
          aria-label="Pagamentos"
          className="mt-3 min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0"
        >
          <h2 className="py-1.5 text-xs font-bold text-text-muted md:px-1">Pagamentos</h2>
          <div className="-mx-4 border-y border-border bg-surface px-4 md:mx-0 md:rounded-md md:border md:px-3">
            {order.discountMinor > 0n ? (
              <dl className="space-y-1 border-b border-border py-2 text-[13px]">
                <Line label="Subtotal" value={brl(view.subtotalMinor)} />
                <Line label="Desconto" value={`− ${brl(order.discountMinor)}`} />
              </dl>
            ) : null}
            {order.payments.length > 0 ? (
              <ul className="divide-y divide-border text-[13px]">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="flex justify-between gap-3 py-2">
                    <span>
                      {payment.advance ? 'Adiantamento' : 'Pagamento'}
                      <span className="block text-xs text-text-muted">
                        {paymentMethodLabels[payment.method]} ·{' '}
                        {formatDate(payment.paidAt, PROTOTYPE_NOW)}
                      </span>
                    </span>
                    <span className="font-mono text-xs">{brl(payment.amountMinor)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-3 text-[13px] text-text-muted">Nenhum pagamento registrado.</p>
            )}
          </div>
        </section>

        <section className="mt-3 min-w-0 lg:col-start-1 md:px-1">
          <h2 className="mb-1 text-xs font-bold text-text-muted">Histórico</h2>
          <ol>
            {[...order.history].reverse().map((entry, index) => (
              <li key={index} className="flex gap-3 border-b border-border py-2 text-[13px]">
                <span className="w-20 shrink-0 text-text-muted">
                  {formatDate(entry.at, PROTOTYPE_NOW)}
                </span>
                <span>{entry.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {panel === 'delivery' ? <DeliverySheet view={view} onClose={close} /> : null}
      {panel === 'payment' ? <PaymentSheet view={view} onClose={close} /> : null}
      {panel === 'share' ? <ShareSheet view={view} onClose={close} /> : null}
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function DeliverySheet({ view, onClose }: { view: OrderView; onClose: () => void }) {
  const { dispatch, notify } = usePrototype();
  const available = view.items.filter((item) => item.allocatedQuantity > item.deliveredQuantity);
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      available.map((item) => [item.id, item.allocatedQuantity - item.deliveredQuantity]),
    ),
  );
  const count = Object.values(quantities).reduce((total, quantity) => total + quantity, 0);

  return (
    <Sheet
      open
      title="Confirmar entrega"
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          disabled={count === 0}
          onClick={() => {
            dispatch({
              type: 'confirmDelivery',
              orderId: view.order.id,
              quantities,
              at: PROTOTYPE_NOW,
            });
            notify(`Entrega confirmada: ${count} un.`);
            onClose();
          }}
        >
          Entregar {count} un.
        </Button>
      }
    >
      <ul className="divide-y divide-border">
        {available.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-3">
            <span>{item.productName}</span>
            <QuantityStepper
              label={`Entregar ${item.productName}`}
              min={0}
              max={item.allocatedQuantity - item.deliveredQuantity}
              value={quantities[item.id] ?? 0}
              onChange={(quantity) => setQuantities((q) => ({ ...q, [item.id]: quantity }))}
            />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function PaymentSheet({ view, onClose }: { view: OrderView; onClose: () => void }) {
  const { dispatch, notify } = usePrototype();
  const [amount, setAmount] = useState(view.balanceMinor);
  const [method, setMethod] = useState<PaymentMethod>('pix');
  const tooMuch = amount > view.balanceMinor;

  return (
    <Sheet
      open
      title="Registrar pagamento"
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          disabled={amount === 0n || tooMuch}
          onClick={() => {
            dispatch({
              type: 'registerPayment',
              orderId: view.order.id,
              amountMinor: amount,
              method,
              at: PROTOTYPE_NOW,
            });
            notify(`Pagamento de ${brl(amount)} registrado.`);
            onClose();
          }}
        >
          Registrar {brl(amount)}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Field
          label="Valor recebido"
          hint={
            tooMuch
              ? `Informe no máximo ${brl(view.balanceMinor)}`
              : `Saldo: ${brl(view.balanceMinor)}`
          }
        >
          <MoneyInput label="Valor recebido" currency="BRL" value={amount} onChange={setAmount} />
        </Field>
        <Field label="Forma">
          <select
            className={controlClass}
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          >
            {Object.entries(paymentMethodLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Sheet>
  );
}

function summaryText(view: OrderView): string {
  const lines = view.items.map(
    (item) => `${item.quantity} × ${item.productName} — ${brl(item.subtotalMinor)}`,
  );
  return [
    `Pedido #${view.order.number} — ${view.customerName}`,
    '',
    ...lines,
    '',
    ...(view.order.discountMinor > 0n ? [`Desconto: ${brl(view.order.discountMinor)}`] : []),
    `Total: ${brl(view.totalMinor)}`,
    `Pago: ${brl(view.paidMinor)}`,
    `Saldo: ${brl(view.balanceMinor)}`,
  ].join('\n');
}

function ShareSheet({ view, onClose }: { view: OrderView; onClose: () => void }) {
  const { notify } = usePrototype();
  const text = summaryText(view);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      notify('Resumo copiado.');
    } catch {
      notify('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
    onClose();
  }

  return (
    <Sheet
      open
      title="Enviar resumo"
      onClose={onClose}
      footer={
        <>
          <Button onClick={copy}>Copiar texto</Button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center rounded-sm bg-accent px-3 text-[15px] font-medium text-on-accent md:h-8 md:text-[13px]"
          >
            Abrir WhatsApp
          </a>
        </>
      }
    >
      <pre className="whitespace-pre-wrap rounded-md bg-surface-subtle p-3 font-sans text-[13px]">
        {text}
      </pre>
    </Sheet>
  );
}
