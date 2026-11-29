'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EmptyState, PageHeader } from '@/components/page-header';
import { buttonClass } from '@/components/ui/button';
import { ListSkeleton, RecordList } from '@/components/ui/record-list';
import { amountIn } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { formatShortDate } from '@/lib/format';
import { messages } from '@/messages/pt-BR';
import { CYCLES_KEY, purchasingApi } from './api';

const dayOf = (date: string) => formatShortDate(new Date(`${date}T12:00:00Z`));
const units = (count: number) => (count === 1 ? '1 un.' : `${count} un.`);

export function CyclesScreen() {
  const router = useRouter();
  const { organization } = useSession();
  const amount = amountIn(organization.baseCurrency);
  const cycles = useQuery({ queryKey: CYCLES_KEY, queryFn: purchasingApi.cycles });
  const open = cycles.data?.filter((cycle) => cycle.status === 'open') ?? [];
  const missing = open.reduce((sum, cycle) => sum + cycle.missingUnits, 0);

  return (
    <>
      <PageHeader
        title={messages.nav.purchasing}
        description={
          cycles.data
            ? `${missing} ${
                missing === 1
                  ? 'unidade falta nas listas abertas'
                  : 'unidades faltam nas listas abertas'
              }`
            : undefined
        }
        actions={
          <>
            <Link href="/compras/despesas" className={buttonClass()}>
              Despesas gerais
            </Link>
            <Link href="/compras/sobras" className={buttonClass()}>
              Sobras
            </Link>
            <Link href="/compras/nova" className={buttonClass('primary')}>
              <Plus size={16} aria-hidden /> Nova lista
            </Link>
          </>
        }
      />
      {!cycles.data ? (
        cycles.error ? (
          <QueryState error={cycles.error} onRetry={() => cycles.refetch()} />
        ) : (
          <ListSkeleton />
        )
      ) : cycles.data.length === 0 ? (
        <EmptyState>
          <p>{messages.empty.purchasing}</p>
          <Link href="/compras/nova" className={buttonClass('primary', 'md', 'mt-4')}>
            Montar a primeira lista
          </Link>
        </EmptyState>
      ) : (
        <RecordList
          label="Listas de compras"
          rows={cycles.data}
          onOpen={(cycle) => router.push(`/compras/${cycle.id}`)}
          columns={[
            { header: 'Lista', cell: (cycle) => cycle.name },
            { header: 'Data', cell: (cycle) => dayOf(cycle.startsOn) },
            {
              header: 'Situação',
              cell: (cycle) => (cycle.status === 'open' ? 'Aberta' : 'Fechada'),
            },
            { header: 'Falta', cell: (cycle) => units(cycle.missingUnits), numeric: true },
            { header: 'Gasto', cell: (cycle) => amount(cycle.spentMinor), numeric: true },
          ]}
          summary={(cycle) => ({
            title: cycle.name,
            value: amount(cycle.spentMinor),
            meta: `${dayOf(cycle.startsOn)} · ${
              cycle.status === 'open' ? `falta ${units(cycle.missingUnits)}` : 'fechada'
            }`,
          })}
        />
      )}
    </>
  );
}
