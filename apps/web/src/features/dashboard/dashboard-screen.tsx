'use client';

import { type AttentionOrderDto, type DashboardDto, dashboardSchema } from '@ordely/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Avatar } from '@/components/ui/avatar';
import { buttonClass } from '@/components/ui/button';
import { ListSkeleton } from '@/components/ui/record-list';
import { Select } from '@/components/ui/select';
import { amountIn } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { api } from '@/lib/api';
import { formatShortDate } from '@/lib/format';
import { messages } from '@/messages/pt-BR';
import { currentMonth, monthName, recentMonths, shiftMonth } from './months';
import { WeekChart } from './week-chart';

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
      <PageHeader
        title={messages.nav.dashboard}
        description={<span className="hidden md:inline">{organization.name}</span>}
        actions={
          data && data.orders > 0 ? (
            <Select
              label="Mês dos indicadores"
              className="w-52! rounded-full!"
              value={month}
              options={recentMonths(MONTHS).map((value) => ({ value, label: monthName(value) }))}
              onChange={setMonth}
            />
          ) : null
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
          <Link href="/pedidos/novo" className={buttonClass('primary', 'md', 'mt-4')}>
            Registrar o primeiro pedido
          </Link>
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          <Flow data={data} amount={amount} />
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="flex min-w-0 flex-col gap-4">
              <Attention data={data} amount={amount} />
              <Panel title="Vendido e recebido por semana">
                <WeekChart weeks={data.weeks} amount={amount} />
              </Panel>
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <Panel title="No mês" label="Período" flush>
                <dl className="divide-y divide-border">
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
              </Panel>
              <Debtors data={data} amount={amount} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** O caminho de um pedido, da venda ao recebimento, com o que há em cada etapa. */
function Flow({ data, amount }: { data: DashboardDto; amount: (minor: string) => string }) {
  const steps = [
    {
      title: 'Pedidos do mês',
      href: '/pedidos',
      figure: data.periodOrders,
      note: `${amount(data.period.salesMinor)} vendidos`,
      tone: 'ink-surface',
    },
    {
      title: 'Comprar',
      href: data.ordersWithoutCycle > 0 ? '/compras/nova' : '/compras',
      figure: `${data.unitsToBuy} un.`,
      note:
        data.ordersWithoutCycle > 0
          ? `${data.ordersWithoutCycle} ${plural(data.ordersWithoutCycle, 'pedido', 'pedidos')} sem lista`
          : 'faltam nas listas',
      tone: data.unitsToBuy > 0 ? 'bg-accent text-on-accent' : 'bg-surface',
    },
    {
      title: 'Entregar',
      href: '/pedidos?filtro=prontos',
      figure: data.ordersReady,
      note: plural(data.ordersReady, 'pedido pronto', 'pedidos prontos'),
      tone: 'bg-surface',
    },
    {
      title: 'Receber',
      href: '/pedidos?filtro=saldo',
      figure: amount(data.receivableMinor),
      note: `em ${data.ordersWithBalance} ${plural(data.ordersWithBalance, 'pedido', 'pedidos')}`,
      tone: 'bg-surface',
    },
  ];
  return (
    <nav
      aria-label="Etapas dos pedidos"
      className="flow grid grid-cols-2 gap-1.5 lg:grid-cols-4 lg:gap-1"
    >
      {steps.map((step) => (
        <Link
          key={step.title}
          href={step.href}
          className={`flex min-w-0 flex-col gap-1 rounded-md px-4 py-4 lg:rounded-none ${step.tone}`}
        >
          <span className="text-[13px] font-semibold">{step.title}</span>
          <span className="truncate font-mono text-[20px] font-bold leading-8 tracking-tighter sm:text-[24px] lg:text-[21px] xl:text-[27px] xl:leading-10 2xl:text-[30px]">
            {step.figure}
          </span>
          <span
            className={`truncate text-[12px] ${step.tone.startsWith('bg-accent') ? '' : 'text-text-muted'}`}
          >
            {step.note}
          </span>
        </Link>
      ))}
    </nav>
  );
}

function Debtors({ data, amount }: { data: DashboardDto; amount: (minor: string) => string }) {
  if (data.debtors.length === 0) return null;
  return (
    <section aria-label="Quem mais deve" className="ink-surface rounded-md px-2 py-3">
      <h2 className="px-3 py-1 text-[15px] font-semibold">Quem mais deve</h2>
      <ul>
        {data.debtors.map((debtor) => (
          <li key={debtor.customerId}>
            <Link
              href={`/pedidos?cliente=${debtor.customerId}&filtro=saldo`}
              className="flex min-h-14 items-center gap-3 rounded-sm px-3 py-2 hover:bg-surface"
            >
              <Avatar name={debtor.customerName} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{debtor.customerName}</span>
                <span className="block text-xs text-text-muted">
                  {debtor.orders} {plural(debtor.orders, 'pedido', 'pedidos')}
                </span>
              </span>
              <span className="shrink-0 font-mono text-[13px] text-accent-text">
                {amount(debtor.balanceMinor)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Indicator({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    // Numa lista de descrição, termo e valores são filhos diretos do mesmo grupo.
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 md:px-5">
      <dt className="text-[13px] text-text-muted">{label}</dt>
      <dd className="font-mono text-[18px] font-bold">{value}</dd>
      <dd className="w-full text-xs text-text-muted">{note}</dd>
    </div>
  );
}

/** Primeiro o que pede ação, cada item com o caminho direto (PRODUCT §8). */
function Attention({ data, amount }: { data: DashboardDto; amount: (minor: string) => string }) {
  const { late, ready, unpaid, unavailable } = data.attention;
  const nothing = late.total + ready.total + unpaid.total + unavailable.length === 0;
  const due = (order: AttentionOrderDto) => {
    const when = order.expectedDate
      ? `previsto para ${formatShortDate(new Date(`${order.expectedDate}T12:00:00Z`))}`
      : 'sem previsão';
    return order.balanceMinor === '0'
      ? `${when} · pago`
      : `${when} · deve ${amount(order.balanceMinor)}`;
  };

  return (
    <Panel title={messages.dashboard.attention} flush>
      {nothing ? (
        <p className="px-4 pb-4 text-text-muted md:px-5">{messages.dashboard.attentionEmpty}</p>
      ) : null}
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
    </Panel>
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
        <li className="px-4 py-2 text-xs text-text-muted md:px-5">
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
    <div>
      <h3 className="flex items-center justify-between bg-surface-subtle px-4 py-2 text-xs font-semibold text-text-muted md:px-5">
        {title} <span className="font-mono font-normal">{count}</span>
      </h3>
      <ul className="divide-y divide-border">{children}</ul>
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
        className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-surface-subtle md:px-5"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block truncate text-xs text-text-muted">{detail}</span>
        </span>
        <span className={buttonClass('secondary', 'sm', 'pointer-events-none')}>{action}</span>
      </Link>
    </li>
  );
}
