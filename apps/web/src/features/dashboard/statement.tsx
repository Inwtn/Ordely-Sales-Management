import type { InsightsDto } from '@ordely/contracts';
import type { ReactNode } from 'react';
import { change } from './change';
import { Key, Sparkline, TrendChart } from './charts';
import { monthName, shortMonthName } from './months';

type Month = InsightsDto['trend'][number];

/** Vendas divididas pelos pedidos do mês; sem pedidos, não há ticket. */
const ticket = (month: Month) =>
  month.orders === 0 ? '0' : String(BigInt(month.salesMinor) / BigInt(month.orders));

function Change({ current, previous }: { current: string; previous: string }) {
  const percent = change(current, previous);
  if (percent === null) return <span className="text-text-muted">–</span>;
  return (
    <span className={percent < 0 ? 'text-danger' : percent > 0 ? 'text-success' : ''}>
      {percent > 0 ? '+' : ''}
      {percent}%
    </span>
  );
}

const delta = (current: string, previous: string) => {
  const percent = change(current, previous);
  return percent === null ? null : (
    <span className={percent < 0 ? 'text-danger' : percent > 0 ? 'text-success' : ''}>
      {percent > 0 ? '+' : percent < 0 ? '−' : ''}
      {Math.abs(percent)}%
    </span>
  );
};

/**
 * A fileira de números do mês (DESIGN §9): o vendido em destaque, depois recebido, lucro realizado,
 * ticket médio e a receber, cada um com a variação sobre o mês anterior e a linha dos seis meses.
 */
export function Figures({
  trend,
  amount,
  receivable,
}: {
  trend: Month[];
  amount: (minor: string) => string;
  receivable: ReactNode;
}) {
  const current = trend.at(-1)!;
  const previous = trend.at(-2)!;
  const before = shortMonthName(previous.month);
  const figures = [
    {
      label: `Vendido em ${monthName(current.month).split(' ')[0]}`,
      value: current.salesMinor,
      series: trend.map((m) => Number(m.salesMinor)),
      color: 'var(--chart-sold)',
      note: (
        <>
          {delta(current.salesMinor, previous.salesMinor)} sobre {before} ·{' '}
          {current.orders === 1 ? '1 pedido' : `${current.orders} pedidos`}
        </>
      ),
    },
    {
      label: 'Recebido',
      value: current.receivedMinor,
      series: trend.map((m) => Number(m.receivedMinor)),
      color: 'var(--chart-received)',
      note: (
        <>
          {delta(current.receivedMinor, previous.receivedMinor)} sobre {before}
        </>
      ),
    },
    ...(current.realizedProfitMinor === null
      ? []
      : [
          {
            label: 'Lucro realizado',
            value: current.realizedProfitMinor,
            series: trend.map((m) => Number(m.realizedProfitMinor ?? 0)),
            color: 'var(--chart-profit)',
            note: (
              <>
                {delta(current.realizedProfitMinor, previous.realizedProfitMinor ?? '0')} sobre{' '}
                {before}
              </>
            ),
          },
        ]),
    {
      label: 'Ticket médio',
      value: ticket(current),
      series: trend.map((m) => Number(ticket(m))),
      color: 'var(--chart-4)',
      note: (
        <>
          {delta(ticket(current), ticket(previous))} sobre {before}
        </>
      ),
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px md:grid-cols-3 xl:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]">
      {figures.map((figure, i) => (
        <div
          key={figure.label}
          className={`flex min-w-0 flex-col bg-surface px-5 pb-4 pt-4 ${i === 0 ? 'col-span-2 md:col-span-3 xl:col-span-1' : ''}`}
        >
          <dt className="text-[13px] text-text-muted">{figure.label}</dt>
          <dd
            className={`whitespace-nowrap font-semibold tracking-[-0.03em] ${i === 0 ? 'text-[34px] leading-tight md:text-[40px]' : 'text-[22px]'}`}
          >
            {amount(figure.value)}
          </dd>
          <dd className="text-[12px] text-text-muted">{figure.note}</dd>
          <dd className="mt-auto pt-3">
            <Sparkline values={figure.series} color={figure.color} />
          </dd>
        </div>
      ))}
      {receivable}
    </dl>
  );
}

/**
 * Os seis meses num gráfico: vendido em barras, recebido e lucro realizado em linhas, o mês
 * escolhido em violeta cheio. A tabela com todos os números fica a um clique, para quem quer
 * comparar linha a linha e para o leitor de tela.
 */
export function Statement({
  trend,
  amount,
  ready,
}: {
  trend: Month[];
  amount: (minor: string) => string;
  /** Pedidos prontos que ainda não contam no lucro. */
  ready: number;
}) {
  const current = trend.at(-1)!;
  const previous = trend.at(-2)!;
  const profit = current.realizedProfitMinor !== null;

  const rows = [
    { label: 'Vendas', value: (m: Month) => m.salesMinor },
    { label: 'Recebido', value: (m: Month) => m.receivedMinor },
    ...(profit
      ? [{ label: 'Lucro realizado', value: (m: Month) => m.realizedProfitMinor ?? '0' }]
      : []),
    { label: 'Pedidos', value: (m: Month) => String(m.orders), count: true },
    { label: 'Ticket médio', value: ticket },
  ];

  return (
    <section aria-label="Resultado dos últimos seis meses" className="min-w-0">
      <header className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-[14px] font-semibold">
          {profit ? 'Vendido, recebido e lucro' : 'Vendido e recebido'}
        </h2>
        <Key
          items={[
            { label: 'Vendido', color: 'var(--chart-sold)' },
            { label: 'Recebido', color: 'var(--chart-received)', line: true },
            ...(profit
              ? [{ label: 'Lucro realizado', color: 'var(--chart-profit)', line: true }]
              : []),
          ]}
        />
      </header>
      <TrendChart
        points={trend.map((month) => ({
          label: shortMonthName(month.month),
          sold: Number(month.salesMinor),
          received: Number(month.receivedMinor),
          profit: month.realizedProfitMinor === null ? null : Number(month.realizedProfitMinor),
          tip: (
            <>
              <span className="block pb-1 font-semibold">{monthName(month.month)}</span>
              <span className="flex justify-between">
                Vendido <span className="font-mono">{amount(month.salesMinor)}</span>
              </span>
              <span className="flex justify-between">
                Recebido <span className="font-mono">{amount(month.receivedMinor)}</span>
              </span>
              {month.realizedProfitMinor === null ? null : (
                <span className="flex justify-between">
                  Lucro <span className="font-mono">{amount(month.realizedProfitMinor)}</span>
                </span>
              )}
              <span className="flex justify-between">
                Pedidos <span className="font-mono">{month.orders}</span>
              </span>
            </>
          ),
        }))}
      />

      <details className="group mt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[13px] font-medium text-accent-text [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Ver os números dos seis meses</span>
          <span className="hidden group-open:inline">Esconder os números</span>
        </summary>
        <table className="mt-3 w-full text-right text-[13px]">
          <caption className="sr-only">Indicadores por mês, até {monthName(current.month)}</caption>
          <thead>
            <tr className="border-b border-border text-xs text-text-muted">
              <th scope="col" className="py-2 text-left font-medium">
                <span className="sr-only">Indicador</span>
              </th>
              {trend.map((month) => (
                <th
                  key={month.month}
                  scope="col"
                  className={`px-2 py-2 font-medium ${month === current ? 'text-text' : 'max-md:hidden'}`}
                >
                  {shortMonthName(month.month)}
                </th>
              ))}
              <th scope="col" className="py-2 pl-2 font-medium">
                {shortMonthName(current.month)} × {shortMonthName(previous.month)}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(({ label, value, count }) => (
              <tr key={label}>
                <th scope="row" className="py-2 text-left font-medium">
                  {label}
                </th>
                {trend.map((month) => (
                  <td
                    key={month.month}
                    className={`whitespace-nowrap px-2 font-mono ${month === current ? 'font-semibold' : 'text-text-muted max-md:hidden'}`}
                  >
                    {count ? value(month) : amount(value(month))}
                  </td>
                ))}
                <td className="pl-2 font-mono">
                  <Change current={value(current)} previous={value(previous)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {current.realizedProfitMinor !== null && ready > 0 ? (
          <p className="pt-2 text-xs text-text-muted">
            O lucro conta só os pedidos já entregues. Há{' '}
            {ready === 1 ? '1 pronto' : `${ready} prontos`} para entrega.
          </p>
        ) : null}
      </details>
    </section>
  );
}
