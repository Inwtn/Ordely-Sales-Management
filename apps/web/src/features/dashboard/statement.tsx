import type { InsightsDto } from '@ordely/contracts';
import { change } from './change';
import { monthName, shortMonthName } from './months';

type Month = InsightsDto['trend'][number];

/** Altura da maior barra, em px. */
const TALLEST = 150;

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

/**
 * Os seis meses lado a lado. O gráfico é a primeira linha da própria tabela e divide as colunas
 * com ela, então cada número fica embaixo da sua barra. No celular ficam o mês escolhido e a
 * variação.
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
  const largest = Math.max(
    1,
    ...trend.flatMap((month) => [Number(month.salesMinor), Number(month.receivedMinor)]),
  );
  const height = (minor: string) => Math.max(0, (Number(minor) / largest) * TALLEST);
  const column = (month: Month) =>
    month === current ? 'bg-surface px-2' : 'hidden px-2 md:table-cell';

  const rows = [
    { label: 'Vendas', value: (m: Month) => m.salesMinor, strong: true },
    { label: 'Recebido', value: (m: Month) => m.receivedMinor },
    ...(current.realizedProfitMinor === null
      ? []
      : [
          {
            label: 'Lucro realizado',
            value: (m: Month) => m.realizedProfitMinor ?? '0',
            strong: true,
          },
        ]),
    { label: 'Pedidos', value: (m: Month) => String(m.orders), count: true },
    { label: 'Ticket médio', value: ticket },
  ];

  return (
    <section aria-label="Resultado dos últimos seis meses">
      <h2 className="font-display mb-2 text-[16px] font-bold">Resultado dos últimos seis meses</h2>
      <table className="w-full border-y border-border-strong text-right md:table-fixed">
        <caption className="sr-only">Indicadores por mês, até {monthName(current.month)}</caption>
        <thead>
          <tr className="border-b border-border text-xs text-text-muted">
            <th scope="col" className="py-2.5 text-left font-medium md:w-36 xl:w-44">
              <span className="sr-only">Indicador</span>
            </th>
            {trend.map((month) => (
              <th
                key={month.month}
                scope="col"
                className={`py-2.5 text-right font-medium ${column(month)} ${
                  month === current ? 'font-bold text-text' : ''
                }`}
              >
                {shortMonthName(month.month)}
              </th>
            ))}
            <th scope="col" className="py-2.5 pl-2 text-right font-medium md:w-24">
              {shortMonthName(current.month)} × {shortMonthName(previous.month)}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {/* Só o desenho: os mesmos valores estão nas linhas de baixo. */}
          <tr aria-hidden className="hidden border-b border-border-strong! md:table-row">
            <td className="pb-3 text-left align-bottom">
              {[
                ['Vendido', 'var(--chart-sold)'],
                ['Recebido', 'var(--chart-received)'],
              ].map(([label, color]) => (
                <span key={label} className="flex items-center gap-2 text-[13px]">
                  <span className="h-2.5 w-2.5" style={{ background: color }} />
                  {label}
                </span>
              ))}
            </td>
            {trend.map((month) => (
              <td key={month.month} className={`pt-3 align-bottom ${column(month)}`}>
                <div className="flex items-end justify-end gap-0.5" style={{ height: TALLEST }}>
                  {(
                    [
                      ['Vendido', month.salesMinor, 'var(--chart-sold)'],
                      ['Recebido', month.receivedMinor, 'var(--chart-received)'],
                    ] as const
                  ).map(([label, value, color]) => (
                    <span
                      key={label}
                      title={`${label} em ${monthName(month.month)}: ${amount(value)}`}
                      className="w-[18px] rounded-t-sm"
                      style={{ height: height(value), background: color }}
                    />
                  ))}
                </div>
              </td>
            ))}
            <td />
          </tr>
          {rows.map(({ label, value, strong, count }) => {
            const text = (month: Month) => (count ? value(month) : amount(value(month)));
            return (
              <tr key={label} className={strong ? 'font-bold' : ''}>
                <th
                  scope="row"
                  className={`py-2.5 text-left text-[13px] ${strong ? 'font-bold' : 'font-medium'}`}
                >
                  {label}
                </th>
                {trend.map((month) => (
                  <td
                    key={month.month}
                    className={`whitespace-nowrap py-2.5 font-mono text-[12px] tracking-tight xl:text-[13px] ${column(month)}`}
                  >
                    {text(month)}
                  </td>
                ))}
                <td className="py-2.5 pl-2 font-mono text-[13px]">
                  <Change current={value(current)} previous={value(previous)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {current.realizedProfitMinor !== null && ready > 0 ? (
        <p className="pt-2 text-xs text-text-muted">
          O lucro conta só os pedidos já entregues. Há{' '}
          {ready === 1 ? '1 pronto' : `${ready} prontos`} para entrega.
        </p>
      ) : null}
    </section>
  );
}
