import type { DashboardDto, InsightsDto } from '@ordely/contracts';
import Link from 'next/link';
import { Panel } from '@/components/page-header';
import { formatShortDate } from '@/lib/format';

/** Do saldo mais novo ao mais antigo, do tom apagado ao mais forte. */
const AGES = {
  week: { label: 'até 7 dias', color: 'var(--text-faint)' },
  month: { label: '8 a 30', color: 'var(--text-muted)' },
  older: { label: 'mais de 30', color: 'var(--text)' },
} as const;

/** Quanto falta receber, há quanto tempo e de quem. */
export function Debtors({
  data,
  aging,
  amount,
}: {
  data: DashboardDto;
  aging: InsightsDto['aging'] | undefined;
  amount: (minor: string) => string;
}) {
  return (
    <Panel
      title="Quem deve"
      action={
        data.receivableMinor === null ? null : (
          <span className="font-mono text-[15px]">{amount(data.receivableMinor)}</span>
        )
      }
    >
      {data.debtors.length === 0 ? (
        <p className="py-3 text-text-muted">Ninguém está devendo.</p>
      ) : (
        <>
          {aging ? (
            <>
              <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                {aging.map((age) =>
                  age.balanceMinor === '0' ? null : (
                    <span
                      key={age.range}
                      style={{
                        flexGrow: Number(age.balanceMinor),
                        background: AGES[age.range].color,
                      }}
                    />
                  ),
                )}
              </div>
              <ul
                aria-label="A receber por idade"
                className="flex flex-wrap gap-x-4 gap-y-1 py-2 text-xs text-text-muted"
              >
                {aging.map((age) => (
                  <li key={age.range} className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="h-2 w-2"
                      style={{ background: AGES[age.range].color }}
                    />
                    {AGES[age.range].label}{' '}
                    <span className="font-mono">{amount(age.balanceMinor)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <table className="w-full text-right">
            <caption className="sr-only">Clientes que mais devem</caption>
            <thead>
              <tr className="border-b border-border text-xs text-text-muted">
                <th scope="col" className="py-2 text-left font-medium">
                  Cliente
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  Desde
                </th>
                <th scope="col" className="py-2 pl-2 font-medium">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.debtors.map((debtor) => (
                <tr key={debtor.customerId} className="text-[13px]">
                  <th scope="row" className="w-full max-w-0 truncate text-left font-medium">
                    <Link
                      href={`/pedidos?cliente=${debtor.customerId}&filtro=saldo`}
                      className="flex min-h-11 items-center hover:text-accent-text md:min-h-10"
                    >
                      <span className="truncate">{debtor.customerName}</span>
                    </Link>
                  </th>
                  <td className="px-2 font-mono text-text-muted">
                    {formatShortDate(new Date(`${debtor.since}T12:00:00Z`))}
                  </td>
                  <td className="whitespace-nowrap pl-2 font-mono">
                    {amount(debtor.balanceMinor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
  );
}
