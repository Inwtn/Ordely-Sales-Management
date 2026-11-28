'use client';

import { type AttentionOrderDto, type DashboardDto, dashboardSchema } from '@ordely/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { controlClass } from '@/components/ui/field';
import { ListSkeleton } from '@/components/ui/record-list';
import { amountIn } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { api } from '@/lib/api';
import { formatShortDate } from '@/lib/format';
import { messages } from '@/messages/pt-BR';
import { currentMonth, monthName, recentMonths, shiftMonth } from './months';

const MONTHS = 12;

export function DashboardScreen() {
  const [month, setMonth] = useState(() => currentMonth());
  const { organization } = useSession();
  const dashboard = useQuery({
    // Começa por "purchasing" para ser relido quando compras e pedidos mudam.
    queryKey: ['purchasing', 'dashboard', month],
    queryFn: () => api.get(`/dashboard?month=${month}`, dashboardSchema),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
  const amount = amountIn(organization.baseCurrency);
  const data = dashboard.data;

  return (
    <>
      <Summary
        title={messages.nav.dashboard}
        figure={data ? amount(data.receivableMinor) : '–'}
        caption="a receber, no total"
        stats={
          data
            ? [
                {
                  label: 'Prontos para entrega',
                  value: stat(data.ordersReady, '/pedidos?filtro=prontos', 'Ver prontos'),
                },
                {
                  label: 'Sem lista de compras',
                  value: stat(data.ordersWithoutCycle, '/compras/nova', 'Montar lista'),
                },
              ]
            : []
        }
      />
      {!data ? (
        dashboard.error ? (
          <QueryState error={dashboard.error} onRetry={() => dashboard.refetch()} />
        ) : (
          <ListSkeleton />
        )
      ) : data.orders === 0 ? (
        <EmptyState>
          <p>O painel começa a falar quando houver pedidos.</p>
          <Link href="/pedidos/novo" className="mt-3 inline-block text-accent-text">
            Registrar o primeiro pedido
          </Link>
        </EmptyState>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Attention data={data} amount={amount} />
          <section aria-label="Período">
            <div className="flex items-center justify-between gap-2 py-1">
              <h2 className="text-[13px] font-bold">No mês</h2>
              <select
                aria-label="Mês dos indicadores"
                className={`${controlClass} w-52!`}
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              >
                {recentMonths(MONTHS).map((value) => (
                  <option key={value} value={value}>
                    {monthName(value)}
                  </option>
                ))}
              </select>
            </div>
            <dl className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
              <Indicator
                label="Vendas"
                value={amount(data.period.salesMinor)}
                note={`${monthName(shiftMonth(data.month, -1))}: ${amount(data.previous.salesMinor)}`}
              />
              <Indicator
                label="Recebido"
                value={amount(data.period.receivedMinor)}
                note={`${monthName(shiftMonth(data.month, -1))}: ${amount(data.previous.receivedMinor)}`}
              />
              <Indicator
                label="Lucro realizado"
                value={amount(data.period.realizedProfitMinor)}
                note={`Pedidos entregues, menos despesas gerais. ${monthName(
                  shiftMonth(data.month, -1),
                )}: ${amount(data.previous.realizedProfitMinor)}`}
              />
            </dl>
          </section>
        </div>
      )}
    </>
  );
}

/** Contagem do cabeçalho; havendo pedidos, leva direto à ação. */
function stat(count: number, href: string, action: string) {
  if (count === 0) return count;
  return (
    <Link href={href} className="inline-flex min-h-8 items-center gap-2">
      {count} <span className="font-sans text-xs text-accent-text underline">{action}</span>
    </Link>
  );
}

function Indicator({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    // Numa lista de descrição, termo e valores são filhos diretos do mesmo grupo.
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-2 md:px-3">
      <dt className="text-[13px] text-text-muted">{label}</dt>
      <dd className="font-mono text-[16px] font-semibold">{value}</dd>
      <dd className="w-full text-xs text-text-muted">{note}</dd>
    </div>
  );
}

/** Primeiro o que pede ação, cada item com o caminho direto (PRODUCT §8). */
function Attention({ data, amount }: { data: DashboardDto; amount: (minor: string) => string }) {
  const { late, ready, unpaid, unavailable } = data.attention;
  const nothing = late.total + ready.total + unpaid.total + unavailable.length === 0;
  const due = (order: AttentionOrderDto) =>
    order.expectedDate
      ? `previsto para ${formatShortDate(new Date(`${order.expectedDate}T12:00:00Z`))}`
      : 'sem previsão';

  return (
    <section aria-label={messages.dashboard.attention} className="min-w-0">
      <h2 className="py-2 text-[13px] font-bold">{messages.dashboard.attention}</h2>
      {nothing ? <EmptyState>{messages.dashboard.attentionEmpty}</EmptyState> : null}
      <OrderGroup title="Atrasados" group={late} action="Abrir" detail={due} />
      <OrderGroup
        title="Prontos para entrega"
        group={ready}
        action="Entregar"
        detail={due}
        more="/pedidos?filtro=prontos"
      />
      <OrderGroup
        title="Entregues com saldo"
        group={unpaid}
        action="Receber"
        detail={(order) => `deve ${amount(order.balanceMinor)}`}
        more="/pedidos?filtro=saldo"
      />
      {unavailable.length > 0 ? (
        <Group title="Indisponíveis nas listas" count={unavailable.length}>
          {unavailable.map((item) => (
            <Item
              key={`${item.cycleId}-${item.productId}`}
              href={`/compras/${item.cycleId}?filtro=indisponivel`}
              title={item.productName}
              detail={`${item.cycleName}${item.waiting > 0 ? ` · pedidos esperam ${item.waiting}` : ''}`}
              action="Ver lista"
            />
          ))}
        </Group>
      ) : null}
    </section>
  );
}

function OrderGroup({
  title,
  group,
  action,
  detail,
  more,
}: {
  title: string;
  group: DashboardDto['attention']['late'];
  action: string;
  detail: (order: AttentionOrderDto) => string;
  more?: string;
}) {
  if (group.total === 0) return null;
  const hidden = group.total - group.orders.length;
  return (
    <Group title={title} count={group.total}>
      {group.orders.map((order) => (
        <Item
          key={order.orderId}
          href={`/pedidos/${order.orderId}`}
          title={`${order.customerName} #${order.number}`}
          detail={detail(order)}
          action={action}
        />
      ))}
      {hidden > 0 ? (
        <li className="px-4 py-2 text-xs text-text-muted md:px-3">
          {more ? (
            <Link href={more} className="text-accent-text">
              Mais {hidden} na lista de pedidos
            </Link>
          ) : (
            `Mais ${hidden}.`
          )}
        </li>
      ) : null}
    </Group>
  );
}

function Group({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3">
      <h3 className="flex items-center justify-between py-1.5 text-xs font-bold text-text-muted md:px-1">
        {title} <span className="font-mono font-normal">{count}</span>
      </h3>
      <ul className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
        {children}
      </ul>
    </div>
  );
}

function Item({
  href,
  title,
  detail,
  action,
}: {
  href: string;
  title: string;
  detail: string;
  action: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-surface-subtle md:min-h-12 md:px-3"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block truncate text-xs text-text-muted">{detail}</span>
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-accent-text">{action}</span>
      </Link>
    </li>
  );
}
