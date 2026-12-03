'use client';

import { type DashboardDto, dashboardSchema, insightsSchema } from '@ordely/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, PageHeader } from '@/components/page-header';
import { buttonClass } from '@/components/ui/button';
import { ListSkeleton } from '@/components/ui/record-list';
import { Select } from '@/components/ui/select';
import { amountIn } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { api } from '@/lib/api';
import { messages } from '@/messages/pt-BR';
import { Attention } from './attention';
import { Debtors, Receivable } from './debtors';
import { currentMonth, monthName, recentMonths } from './months';
import { Sold } from './sold';
import { Statement } from './statement';

const MONTHS = 12;

export function DashboardScreen() {
  const [month, setMonth] = useState(() => currentMonth());
  const { organization, can } = useSession();
  const dashboard = useQuery({
    // Começa por "purchasing" para ser relido quando compras e pedidos mudam.
    queryKey: ['purchasing', 'dashboard', month],
    queryFn: () => api.get(`/dashboard?month=${month}`, dashboardSchema),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
  const amount = amountIn(organization.baseCurrency);
  const data = dashboard.data;
  const finance = can('finance.read');

  return (
    <>
      <PageHeader
        title={messages.nav.dashboard}
        description={<span className="hidden md:inline">{organization.name}</span>}
        actions={
          finance && data && data.orders > 0 ? (
            <Select
              label="Mês dos indicadores"
              className="w-52!"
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
          {can('sales.write') ? (
            <Link href="/pedidos/novo" className={buttonClass('primary', 'md', 'mt-4')}>
              Registrar o primeiro pedido
            </Link>
          ) : null}
        </EmptyState>
      ) : finance ? (
        <Analysis month={month} data={data} amount={amount} />
      ) : (
        <div className="flex flex-col gap-8">
          <Counts data={data} />
          <Attention data={data} amount={amount} />
        </div>
      )}
    </>
  );
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/**
 * A visão do negócio (DESIGN §7): à esquerda, o mês em um número e o gráfico dos seis meses; à
 * direita, o que fazer agora; embaixo, três colunas com quem deve e o que vendeu. A análise é
 * lida à parte: soma seis meses, e o resto do painel não espera por ela.
 */
function Analysis({
  month,
  data,
  amount,
}: {
  month: string;
  data: DashboardDto;
  amount: (minor: string) => string;
}) {
  const insights = useQuery({
    queryKey: ['purchasing', 'insights', month],
    queryFn: () => api.get(`/dashboard/insights?month=${month}`, insightsSchema),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
  return (
    <div className="flex flex-col gap-10">
      <div className="grid items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* No celular, o que fazer vem antes do resultado. */}
        <div className="min-w-0 xl:order-2">
          <Attention data={data} amount={amount} />
        </div>
        <div className="min-w-0 xl:border-r xl:border-border xl:pr-10">
          {insights.data ? (
            <Statement trend={insights.data.trend} amount={amount} ready={data.ordersReady} />
          ) : insights.error ? (
            <QueryState error={insights.error} onRetry={() => insights.refetch()} />
          ) : (
            <ListSkeleton />
          )}
        </div>
      </div>
      <div className="grid items-start gap-x-10 gap-y-8 border-t border-border pt-6 lg:grid-cols-3">
        <Receivable data={data} aging={insights.data?.aging} amount={amount} />
        <Debtors data={data} amount={amount} />
        {insights.data ? <Sold insights={insights.data} amount={amount} /> : null}
      </div>
    </div>
  );
}

/** Para quem não vê o financeiro: as contagens do mês, sem dinheiro. */
function Counts({ data }: { data: DashboardDto }) {
  const facts = [
    { label: 'Pedidos do mês', value: data.periodOrders, href: '/pedidos' },
    {
      label: plural(data.ordersReady, 'Pronto para entrega', 'Prontos para entrega'),
      value: data.ordersReady,
      href: '/pedidos?filtro=prontos',
    },
    {
      label: plural(data.ordersWithBalance, 'Pedido com saldo', 'Pedidos com saldo'),
      value: data.ordersWithBalance,
      href: '/pedidos?filtro=saldo',
    },
  ];
  return (
    <dl className="flex flex-wrap gap-x-12 gap-y-4">
      {facts.map((fact) => (
        <div key={fact.href}>
          <dt className="text-[12px] text-text-muted">{fact.label}</dt>
          <dd className="mt-0.5 text-[26px] font-semibold tracking-[-0.025em]">
            <Link href={fact.href} className="hover:text-accent-text">
              {fact.value}
            </Link>
          </dd>
        </div>
      ))}
    </dl>
  );
}
