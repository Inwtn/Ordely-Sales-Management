import type { InsightsDto } from '@ordely/contracts';
import { change } from './change';
import { monthName, shortMonthName } from './months';

type Month = InsightsDto['trend'][number];

/** Altura da maior barra, em px. */
const TALLEST = 168;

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
 * O mês em um número só, o vendido, com três apoios e o gráfico dos seis meses: uma série, o mês
 * escolhido em violeta e os outros em cinza (DESIGN §7). A tabela com todos os números fica a um
 * clique, para quem quer comparar linha a linha e para o leitor de tela.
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
  const largest = Math.max(1, ...trend.map((month) => Number(month.salesMinor)));
  const height = (minor: string) => Math.max(2, (Number(minor) / largest) * TALLEST);
  const sold = change(current.salesMinor, previous.salesMinor);

  const facts = [
    { label: 'Recebido', value: amount(current.receivedMinor) },
    ...(current.realizedProfitMinor === null
      ? []
      : [{ label: 'Lucro realizado', value: amount(current.realizedProfitMinor) }]),
    { label: 'Ticket médio', value: amount(ticket(current)) },
  ];

  const rows = [
    { label: 'Vendas', value: (m: Month) => m.salesMinor },
    { label: 'Recebido', value: (m: Month) => m.receivedMinor },
    ...(current.realizedProfitMinor === null
      ? []
      : [{ label: 'Lucro realizado', value: (m: Month) => m.realizedProfitMinor ?? '0' }]),
    { label: 'Pedidos', value: (m: Month) => String(m.orders), count: true },
    { label: 'Ticket médio', value: ticket },
  ];

  return (
    <section aria-label="Resultado dos últimos seis meses" className="min-w-0">
      <h2 className="text-[13px] font-medium text-text-muted">
        Vendido em {monthName(current.month)}
      </h2>
      <p className="mt-1 text-[36px] font-semibold leading-[1.05] tracking-[-0.035em] md:text-[48px]">
        {amount(current.salesMinor)}
      </p>
      <p className="mt-2 text-[13px] text-text-muted">
        {sold === null ? null : (
          <>
            <span className={`font-semibold ${sold < 0 ? 'text-danger' : 'text-success'}`}>
              {sold > 0 ? '+' : ''}
              {sold}%
            </span>{' '}
            sobre {monthName(previous.month).split(' ')[0]} ·{' '}
          </>
        )}
        {current.orders === 1 ? '1 pedido' : `${current.orders} pedidos`}
      </p>
      <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3 border-t border-border pt-4">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-[12px] text-text-muted">{fact.label}</dt>
            <dd className="mt-0.5 whitespace-nowrap text-[17px] font-semibold tracking-[-0.01em]">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* O gráfico repete o que a tabela abaixo diz: fica de fora do leitor de tela. */}
      <div
        aria-hidden
        className="mt-7 grid grid-cols-6 items-end gap-2"
        style={{ height: TALLEST + 52 }}
      >
        {trend.map((month) => {
          const now = month === current;
          return (
            <div
              key={month.month}
              className="group relative flex h-full flex-col items-center justify-end"
            >
              {now ? (
                <span className="mb-1.5 text-[12px] font-semibold">{amount(month.salesMinor)}</span>
              ) : null}
              <span
                className={`w-full max-w-9 rounded-t ${now ? 'bg-accent' : 'bg-border-strong group-hover:bg-text-faint'}`}
                style={{ height: height(month.salesMinor) }}
              />
              <span
                className={`mt-2 text-[12px] ${now ? 'font-semibold text-text' : 'text-text-muted'}`}
              >
                {shortMonthName(month.month)}
              </span>
              <span className="menu pointer-events-none absolute bottom-full z-10 mb-1 hidden w-44 p-2.5 text-[12px] group-hover:block">
                <span className="block pb-1 font-semibold">{monthName(month.month)}</span>
                <span className="flex justify-between">
                  Vendido <span className="font-mono">{amount(month.salesMinor)}</span>
                </span>
                <span className="flex justify-between">
                  Recebido <span className="font-mono">{amount(month.receivedMinor)}</span>
                </span>
                <span className="flex justify-between">
                  Pedidos <span className="font-mono">{month.orders}</span>
                </span>
              </span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-border" />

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
