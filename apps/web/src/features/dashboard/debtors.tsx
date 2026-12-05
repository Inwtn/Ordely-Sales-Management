import type { DashboardDto, InsightsDto } from '@ordely/contracts';
import Link from 'next/link';
import { Panel } from '@/components/page-header';
import { formatShortDate } from '@/lib/format';
import { Meter, ShareBar } from './charts';

const daysSince = (date: string) =>
  (Date.now() - new Date(`${date}T12:00:00Z`).getTime()) / 86_400_000;

const AGES = {
  week: { label: 'Até 7 dias', color: 'var(--chart-2)' },
  month: { label: '8 a 30 dias', color: 'var(--chart-4)' },
  older: { label: 'Mais de 30 dias', color: 'var(--chart-3)' },
} as const;

type Aging = InsightsDto['aging'];

const share = (aging: Aging, minor: string) => {
  const total = aging.reduce((sum, age) => sum + Number(age.balanceMinor), 0);
  return total === 0 ? 0 : Math.round((Number(minor) / total) * 100);
};

const parts = (aging: Aging) =>
  aging.map((age) => ({ value: Number(age.balanceMinor), color: AGES[age.range].color }));

/** A receber na fileira de números: o total e a barra por idade, no lugar da linha do tempo. */
export function ReceivableFigure({
  data,
  aging,
  amount,
}: {
  data: DashboardDto;
  aging: Aging | undefined;
  amount: (minor: string) => string;
}) {
  if (data.receivableMinor === null) return null;
  const older = aging?.find((age) => age.range === 'older');
  return (
    <div className="flex min-w-0 flex-col bg-surface px-5 pb-4 pt-4">
      <dt className="text-[13px] text-text-muted">A receber</dt>
      <dd className="whitespace-nowrap text-[22px] font-semibold tracking-[-0.03em]">
        {amount(data.receivableMinor)}
      </dd>
      <dd className="text-[12px] text-text-muted">
        {aging && older && older.balanceMinor !== '0' ? (
          <>
            <span className="text-warning">{share(aging, older.balanceMinor)}%</span> há mais de 30
            dias
          </>
        ) : data.ordersWithBalance === 1 ? (
          '1 pedido com saldo'
        ) : (
          `${data.ordersWithBalance} pedidos com saldo`
        )}
      </dd>
      <dd className="mt-auto pt-3">{aging ? <ShareBar parts={parts(aging)} /> : null}</dd>
    </div>
  );
}

/**
 * Quanto falta receber e há quanto tempo: a barra repartida por idade e uma linha por parte, com
 * os pedidos, o valor e a parte do total. Âmbar só no saldo com mais de 30 dias (DESIGN §2).
 */
export function Receivable({
  data,
  aging,
  amount,
}: {
  data: DashboardDto;
  aging: Aging | undefined;
  amount: (minor: string) => string;
}) {
  if (data.receivableMinor === null) return null;
  return (
    <Panel
      title="A receber"
      action={<span className="text-[12px] text-text-muted">por tempo em aberto</span>}
    >
      {aging ? (
        <>
          <ShareBar parts={parts(aging)} />
          <ul aria-label="A receber por idade" className="mt-3 flex flex-col gap-2">
            {aging.map((age) => (
              <li key={age.range} className="flex items-center gap-2.5 text-[13px]">
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-[2px]"
                  style={{ background: AGES[age.range].color }}
                />
                <span className="min-w-0 flex-1 truncate">
                  {AGES[age.range].label}
                  <span className="text-text-muted">
                    {' '}
                    · {age.orders === 1 ? '1 pedido' : `${age.orders} pedidos`}
                  </span>
                </span>
                <span
                  className={`whitespace-nowrap font-mono font-semibold ${age.range === 'older' && age.balanceMinor !== '0' ? 'text-warning' : ''}`}
                >
                  {amount(age.balanceMinor)}
                </span>
                <span className="w-10 text-right font-mono text-text-muted">
                  {share(aging, age.balanceMinor)}%
                </span>
              </li>
            ))}
          </ul>
        </>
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
        <ul className="flex flex-col gap-1">
          {data.debtors.map((debtor) => (
            <li key={debtor.customerId}>
              <Link
                href={`/pedidos?cliente=${debtor.customerId}&filtro=saldo`}
                className="block py-1.5 text-[13px] hover:text-accent-text"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{debtor.customerName}</span>
                    <span className="text-text-muted">
                      {' '}
                      · desde {formatShortDate(new Date(`${debtor.since}T12:00:00Z`))}
                    </span>
                  </span>
                  <span className="whitespace-nowrap font-mono font-semibold">
                    {amount(debtor.balanceMinor)}
                  </span>
                </span>
                <Meter
                  value={Number(debtor.balanceMinor)}
                  max={Number(data.debtors[0]!.balanceMinor)}
                  color={daysSince(debtor.since) > 30 ? 'var(--chart-3)' : 'var(--chart-rest)'}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
