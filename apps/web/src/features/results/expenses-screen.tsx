'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { ListSkeleton } from '@/components/ui/record-list';
import { amountIn, asCurrency } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { expensesKey, resultsApi } from './api';
import { ExpenseList } from './expense-list';
import { ExpenseSheet } from './expense-sheet';

const thisMonth = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
    .format(new Date())
    .slice(0, 7);

/** Despesas que não pertencem a uma lista. */
export function ExpensesScreen() {
  const { organization } = useSession();
  const base = asCurrency(organization.baseCurrency);
  const [month, setMonth] = useState(thisMonth);
  const [adding, setAdding] = useState(false);
  const expenses = useQuery({
    queryKey: expensesKey(month),
    queryFn: () => resultsApi.expenses(month),
  });

  return (
    <>
      <Summary
        title="Despesas gerais"
        aside={
          <Link href="/compras" className="inline-flex h-7 items-center gap-1">
            <ArrowLeft size={14} aria-hidden /> Compras
          </Link>
        }
        figure={expenses.data ? amountIn(base)(expenses.data.totalMinor) : '–'}
        caption={month ? 'no mês' : 'no total'}
      />
      <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div className="md:w-56">
          <Field label="Mês">
            <Input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </Field>
        </div>
        <Button variant="primary" onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden /> Nova despesa
        </Button>
      </div>
      {!expenses.data ? (
        expenses.error ? (
          <QueryState error={expenses.error} onRetry={() => expenses.refetch()} />
        ) : (
          <ListSkeleton />
        )
      ) : expenses.data.items.length === 0 ? (
        <EmptyState>
          Nenhuma despesa geral neste período. Despesas de uma viagem são registradas na própria
          lista de compras.
        </EmptyState>
      ) : (
        <div className="-mx-4 border-y border-border bg-surface px-4 md:mx-0 md:rounded-md md:border md:px-3">
          <ExpenseList expenses={expenses.data.items} base={base} editable />
        </div>
      )}
      {adding ? (
        <ExpenseSheet
          cycleId={null}
          base={base}
          rates={expenses.data?.suggestedRates ?? {}}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
