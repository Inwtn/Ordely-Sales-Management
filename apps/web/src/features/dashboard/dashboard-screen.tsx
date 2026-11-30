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
import { Debtors } from './debtors';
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
      ) : (
        <div className="flex flex-col gap-6">
          <Flow data={data} amount={amount} />
          {finance ? (
            <Analysis month={month} data={data} amount={amount} />
          ) : (
            <Attention data={data} amount={amount} />
          )}
        </div>
      )}
    </>
  );
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/**
 * A visão do negócio: o resultado dos seis meses e, abaixo, o que vendeu ao lado do que pede
 * ação. A análise é lida à parte: soma seis meses, e o resto do painel não espera por ela.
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
    <>
      {insights.data ? (
        <Statement trend={insights.data.trend} amount={amount} ready={data.ordersReady} />
      ) : insights.error ? (
        <QueryState error={insights.error} onRetry={() => insights.refetch()} />
      ) : (
        <ListSkeleton />
      )}
      <div className="grid items-start gap-x-12 gap-y-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* No celular, o que pede ação vem antes do que vendeu. */}
        <div className="flex min-w-0 flex-col gap-8 xl:order-2">
          <Attention data={data} amount={amount} />
          <Debtors data={data} aging={insights.data?.aging} amount={amount} />
        </div>
        {insights.data ? <Sold insights={insights.data} amount={amount} /> : null}
      </div>
    </>
  );
}

/** O caminho de um pedido, da venda ao recebimento, com o que há em cada etapa. */
function Flow({ data, amount }: { data: DashboardDto; amount: (minor: string) => string }) {
  const { can } = useSession();
  const purchasing = can('purchasing');
  const sold = data.period.salesMinor;
  const steps = [
    {
      title: 'Pedidos do mês',
      href: '/pedidos',
      figure: data.periodOrders,
      note: sold === null ? 'confirmados' : `${amount(sold)} vendidos`,
      tone: 'ink-surface',
    },
    {
      title: 'Comprar',
      href: !purchasing
        ? '/pedidos?filtro=aguardando'
        : data.ordersWithoutCycle > 0
          ? '/compras/nova'
          : '/compras',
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
      // Sem ver o financeiro, a etapa conta os pedidos em vez de somar o dinheiro.
      figure: data.receivableMinor === null ? data.ordersWithBalance : amount(data.receivableMinor),
      note:
        data.receivableMinor === null
          ? plural(data.ordersWithBalance, 'pedido com saldo', 'pedidos com saldo')
          : `em ${data.ordersWithBalance} ${plural(data.ordersWithBalance, 'pedido', 'pedidos')}`,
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
          className={`flex min-w-0 flex-col gap-1 px-4 py-4 ${step.tone}`}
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
