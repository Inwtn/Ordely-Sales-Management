import type { DashboardDto, InsightsDto } from '@ordely/contracts';
import Link from 'next/link';
import { Panel } from '@/components/page-header';
import { formatShortDate } from '@/lib/format';

const AGES = {
  week: 'até 7 dias',
  month: '8 a 30 dias',
  older: 'mais de 30 dias',
} as const;

/**
 * Quanto falta receber e há quanto tempo: uma barra por idade, alinhadas, com o valor ao lado.
 * Âmbar só no saldo com mais de 30 dias (DESIGN §2).
 */
export function Receivable({
  data,
  aging,
  amount,
}: {
  data: DashboardDto;
  aging: InsightsDto['aging'] | undefined;
  amount: (minor: string) => string;
}) {
  if (data.receivableMinor === null) return null;
  const total = Math.max(1, ...(aging ?? []).map((age) => Number(age.balanceMinor)));
  return (
    <Panel title="A receber">
      <p className="text-[26px] font-semibold tracking-[-0.025em]">
        {amount(data.receivableMinor)}
      </p>
      <p className="mb-3 text-[12.5px] text-text-muted">
        {data.ordersWithBalance === 1
          ? '1 pedido com saldo'
          : `${data.ordersWithBalance} pedidos com saldo`}
        , por tempo em aberto
      </p>
      {aging ? (
        <ul aria-label="A receber por idade" className="flex flex-col gap-3">
          {aging.map((age) => (
            <li key={age.range} className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-x-3 gap-y-1.5">
              <span className="flex justify-between gap-2 text-[13px]">
                {AGES[age.range]}
                <span className="text-text-muted">
                  {age.orders === 1 ? '1 ped.' : `${age.orders} ped.`}
                </span>
              </span>
              <span className="row-span-2 self-center text-right font-mono text-[13px]">
                {amount(age.balanceMinor)}
              </span>
              <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                <span
                  className={`block h-full rounded-full ${age.range === 'older' ? 'bg-warning' : 'bg-text-muted'}`}
                  style={{ width: `${(Number(age.balanceMinor) / total) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}

/** Os clientes que mais devem, do maior saldo para o menor. */
export function Debtors({
  data,
  amount,
}: {
  data: DashboardDto;
  amount: (minor: string) => string;
}) {
  if (data.receivableMinor === null) return null;
  return (
    <Panel title="Quem mais deve">
      {data.debtors.length === 0 ? (
        <p className="py-3 text-text-muted">Ninguém está devendo.</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {data.debtors.map((debtor) => (
            <li key={debtor.customerId}>
              <Link
                href={`/pedidos?cliente=${debtor.customerId}&filtro=saldo`}
                className="flex min-h-11 items-center justify-between gap-3 text-[13px] hover:text-accent-text"
              >
                <span className="min-w-0 truncate">
                  <span className="font-medium">{debtor.customerName}</span>
                  <span className="text-text-muted">
                    {' '}
                    · desde {formatShortDate(new Date(`${debtor.since}T12:00:00Z`))}
                  </span>
                </span>
                <span className="whitespace-nowrap font-mono">{amount(debtor.balanceMinor)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
