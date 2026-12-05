'use client';

import { type DashboardDto, dashboardSchema, insightsSchema } from '@ordely/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader, Panel } from '@/components/page-header';
import { ListSkeleton } from '@/components/ui/record-list';
import { Select } from '@/components/ui/select';
import { amountIn } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { api } from '@/lib/api';
import { messages } from '@/messages/pt-BR';
import { Attention } from './attention';
import { Key, WeekBars } from './charts';
import { Debtors, Receivable, ReceivableFigure } from './debtors';
import { FirstSteps } from './first-steps';
import { currentMonth, monthName, recentMonths } from './months';
import { Categories, TopCustomers, TopProducts } from './sold';
import { Figures, Statement } from './statement';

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
        <FirstSteps />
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
 * A visão do negócio (DESIGN §9): uma folha só, dividida por filetes. No alto, os números do mês
 * com a linha dos seis meses; depois o gráfico dos seis meses ao lado do que fazer agora; embaixo,
 * um quadro por pergunta. A análise é lida à parte: soma seis meses, e "Para fazer" não espera.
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
  const ready = insights.data;
  const cell = 'min-w-0 bg-surface p-5';
  return (
    <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
      {ready ? (
        <Figures
          trend={ready.trend}
          amount={amount}
          receivable={<ReceivableFigure data={data} aging={ready.aging} amount={amount} />}
        />
      ) : null}
      <div className="grid gap-px xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* No celular, o que fazer vem antes do resultado. */}
        <div className={`${cell} xl:order-2`}>
          <Attention data={data} amount={amount} />
        </div>
        <div className={cell}>
          {ready ? (
            <Statement trend={ready.trend} amount={amount} ready={data.ordersReady} />
          ) : insights.error ? (
            <QueryState error={insights.error} onRetry={() => insights.refetch()} />
          ) : (
            <ListSkeleton />
          )}
        </div>
      </div>
      {ready ? (
        <>
          <div className="grid gap-px lg:grid-cols-3">
            <div className={cell}>
              <Categories insights={ready} amount={amount} />
            </div>
            <div className={cell}>
              <TopProducts insights={ready} amount={amount} />
            </div>
            <div className={cell}>
              <Weeks data={data} amount={amount} />
            </div>
          </div>
          <div className="grid gap-px lg:grid-cols-3">
            <div className={cell}>
              <Receivable data={data} aging={ready.aging} amount={amount} />
            </div>
            <div className={cell}>
              <Debtors data={data} amount={amount} />
            </div>
            <div className={cell}>
              <TopCustomers insights={ready} amount={amount} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Vendido e recebido em cada quarto do mês escolhido (PRODUCT §8). */
function Weeks({ data, amount }: { data: DashboardDto; amount: (minor: string) => string }) {
  const sold = data.weeks.reduce((sum, week) => sum + BigInt(week.salesMinor), 0n);
  return (
    <Panel
      title="Vendido e recebido por semana"
      action={
        <Key
          items={[
            { label: 'Vendido', color: 'var(--chart-sold)' },
            { label: 'Recebido', color: 'var(--chart-received)' },
          ]}
        />
      }
    >
      {data.weeks.length === 0 || sold === 0n ? (
        <p className="py-3 text-text-muted">Nada vendido neste mês.</p>
      ) : (
        <>
          <WeekBars
            weeks={data.weeks.map((week) => ({
              label: `${week.fromDay}–${week.toDay}`,
              sold: Number(week.salesMinor),
              received: Number(week.receivedMinor),
            }))}
          />
          <table className="sr-only">
            <caption>Vendido e recebido por semana</caption>
            <thead>
              <tr>
                <th scope="col">Dias</th>
                <th scope="col">Vendido</th>
                <th scope="col">Recebido</th>
              </tr>
            </thead>
            <tbody>
              {data.weeks.map((week) => (
                <tr key={week.fromDay}>
                  <th scope="row">
                    {week.fromDay} a {week.toDay}
                  </th>
                  <td>{amount(week.salesMinor)}</td>
                  <td>{amount(week.receivedMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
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
