'use client';

import type { CycleDto, CycleRowDto } from '@ordely/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Fragment, useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { ListSkeleton } from '@/components/ui/record-list';
import { Sheet } from '@/components/ui/sheet';
import { Tile } from '@/components/ui/tile';
import { useToast } from '@/components/ui/toast';
import { Units } from '@/components/ui/units';
import { FormError } from '@/features/auth/auth-shell';
import { useFilters, useSearchShortcut } from '@/features/list/use-filters';
import { amountIn, asCurrency } from '@/features/orders/labels';
import { CycleResultSection } from '@/features/results/cycle-result';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { PROPOSAL_KEY, cycleKey, purchasingApi } from './api';
import { cycleCsv } from './csv';
import {
  LIST_FILTERS,
  type ListFilter,
  STATE_LABELS,
  byCategory,
  matchesSearch,
  waitingFor,
} from './list-logic';
import { OrderPicker, toggled } from './order-picker';
import { PrintList } from './print-list';
import { ProductSheet } from './product-sheet';
import { ProductPurchaseSheet } from './purchase-sheet';
import { useRefreshPurchasing } from './refresh';

type Panel = { productId: string } | 'orders' | 'other' | null;

export function CycleScreen({ id }: { id: string }) {
  const cycle = useQuery({ queryKey: cycleKey(id), queryFn: () => purchasingApi.cycle(id) });
  if (cycle.data) return <CycleView cycle={cycle.data} />;
  return cycle.error ? (
    <QueryState error={cycle.error} onRetry={() => cycle.refetch()} />
  ) : (
    <ListSkeleton />
  );
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${name.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function CycleView({ cycle }: { cycle: CycleDto }) {
  const { organization } = useSession();
  const base = asCurrency(organization.baseCurrency);
  const amount = amountIn(base);
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const { params, set, search, setSearch, term } = useFilters();
  const searchRef = useSearchShortcut();
  const [panel, setPanel] = useState<Panel>(null);
  const open = cycle.status === 'open';

  const slug = params.get('filtro') ?? '';
  const fallback: ListFilter = open ? 'missing' : 'all';
  const filter =
    (Object.keys(LIST_FILTERS) as ListFilter[]).find(
      (name) => slug && LIST_FILTERS[name].slug === slug,
    ) ?? fallback;
  const searched = cycle.rows.filter((row) => matchesSearch(row, term));
  const visible = searched.filter(LIST_FILTERS[filter].match);
  const selected =
    panel && typeof panel === 'object'
      ? cycle.rows.find((row) => row.productId === panel.productId)
      : undefined;

  const close = useMutation({
    mutationFn: () => purchasingApi.close(cycle.id),
    onSuccess: async () => {
      await refresh();
      notify('Lista fechada.');
    },
    onError: (error) => notify(error.message),
  });

  const covered = cycle.rows.reduce((sum, row) => sum + Math.max(0, row.needed - row.missing), 0);

  // No celular, as ações vêm depois da lista: o primeiro produto precisa aparecer cedo.
  const actions = (
    <>
      {open ? <Button onClick={() => setPanel('other')}>Comprar outro produto</Button> : null}
      <Button onClick={() => download(cycle.name, cycleCsv(cycle, base))}>Exportar CSV</Button>
      <Button onClick={() => window.print()}>Imprimir</Button>
      {open ? (
        <Button
          variant="ghost"
          disabled={close.isPending}
          onClick={() => {
            const question =
              'Fechar a lista? O que faltar volta a ficar livre para a próxima, e esta não muda mais.';
            if (window.confirm(question)) close.mutate();
          }}
        >
          Fechar lista
        </Button>
      ) : null}
    </>
  );

  return (
    <>
      <div className="print:hidden">
        <Summary
          title={cycle.name}
          aside={
            <Link href="/compras" className="inline-flex h-7 items-center gap-1">
              <ArrowLeft size={14} aria-hidden /> {open ? 'Aberta' : 'Fechada'}
            </Link>
          }
          figure={cycle.missingUnits}
          caption={cycle.missingUnits === 1 ? 'unidade falta' : 'unidades faltam'}
          stats={[
            { label: 'Gasto', value: amount(cycle.spentMinor) },
            { label: 'Falta gastar', value: `≈ ${amount(cycle.remainingEstimateMinor)}` },
            { label: 'Sem estimativa', value: `${cycle.productsWithoutEstimate} prod.` },
          ]}
        >
          {cycle.neededUnits > 0 ? (
            <progress
              aria-label={`${covered} de ${cycle.neededUnits} unidades compradas`}
              className="cycle-progress mt-3"
              max={cycle.neededUnits}
              value={covered}
            />
          ) : null}
        </Summary>

        <div className="mb-3 flex flex-col gap-2">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <SearchField
              ref={searchRef}
              label="Produto, SKU ou cliente"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="hidden flex-wrap gap-2 md:flex">{actions}</div>
          </div>
          <FilterTabs
            label="Situação"
            value={filter}
            onChange={(value) =>
              set('filtro', value === fallback ? '' : LIST_FILTERS[value].slug || 'falta')
            }
            options={(Object.keys(LIST_FILTERS) as ListFilter[]).map((value) => ({
              value,
              label: LIST_FILTERS[value].label,
              count: searched.filter(LIST_FILTERS[value].match).length,
            }))}
          />
          {open && cycle.ordersOutside > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-accent-subtle px-3 py-2">
              <p>
                {cycle.ordersOutside === 1
                  ? '1 pedido esperando fora desta lista.'
                  : `${cycle.ordersOutside} pedidos esperando fora desta lista.`}
              </p>
              <Button onClick={() => setPanel('orders')}>Adicionar pedidos</Button>
            </div>
          ) : null}
        </div>

        {visible.length === 0 ? (
          <EmptyState>
            {cycle.rows.length === 0 ? (
              'Esta lista não tem produtos.'
            ) : filter === 'missing' && !term ? (
              'Não falta comprar nada nesta lista.'
            ) : (
              <>
                <p>Nenhum produto com esses filtros.</p>
                <Button
                  className="mt-3"
                  onClick={() => {
                    setSearch('');
                    set('filtro', 'todos');
                  }}
                >
                  Ver todos
                </Button>
              </>
            )}
          </EmptyState>
        ) : (
          byCategory(visible).map(([category, rows]) => (
            <Fragment key={category}>
              <h2 className="py-1.5 text-xs font-bold text-text-muted md:px-1">
                {category} <span className="font-mono font-normal">{rows.length}</span>
              </h2>
              <ul className="-mx-4 mb-2 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
                {rows.map((row) => (
                  <li key={row.productId}>
                    <ProductLine
                      row={row}
                      amount={amount}
                      onOpen={() => setPanel({ productId: row.productId })}
                    />
                  </li>
                ))}
              </ul>
            </Fragment>
          ))
        )}
        <CycleResultSection cycleId={cycle.id} base={base} open={open} />
        <div className="mt-3 flex flex-col gap-2 md:hidden">{actions}</div>
      </div>

      <PrintList cycle={cycle} />

      {selected ? (
        <ProductSheet
          key={selected.productId}
          cycle={cycle}
          row={selected}
          base={base}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {panel === 'orders' ? <AddOrders cycleId={cycle.id} onClose={() => setPanel(null)} /> : null}
      {panel === 'other' ? (
        <ProductPurchaseSheet
          cycleId={cycle.id}
          base={base}
          rates={cycle.suggestedRates}
          onClose={() => setPanel(null)}
        />
      ) : null}
    </>
  );
}

function ProductLine({
  row,
  amount,
  onOpen,
}: {
  row: CycleRowDto;
  amount: (minor: string) => string;
  onOpen: () => void;
}) {
  const waiting = waitingFor(row);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-surface-subtle md:px-3"
    >
      <Tile
        state={row.unavailable ? 'unavailable' : row.missing === 0 ? 'done' : 'pending'}
        count={row.missing}
        label={
          row.unavailable
            ? 'Indisponível'
            : row.missing === 0
              ? 'Comprado'
              : `Faltam ${row.missing}`
        }
      />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] font-semibold leading-5 md:text-[13px]">
          {row.name}
        </span>
        <span className="block truncate text-xs text-text-muted">
          {waiting || STATE_LABELS[row.state]}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1 lg:flex-row lg:items-center lg:gap-6">
        {row.needed > 0 ? (
          <Units
            label="Unidades compradas"
            filled={row.needed - row.missing}
            total={row.needed}
            unavailable={row.unavailable}
          />
        ) : (
          <span className="text-xs text-text-muted">{row.bought} de sobra</span>
        )}
        <span className="text-right font-mono text-xs lg:w-28">
          {row.missing > 0 && !row.unavailable
            ? row.remainingEstimateMinor === null
              ? 'sem estimativa'
              : `≈ ${amount(row.remainingEstimateMinor)}`
            : ''}
        </span>
        <span className="hidden w-28 text-right font-mono text-xs xl:block">
          {row.spentMinor === '0' ? '' : amount(row.spentMinor)}
        </span>
      </span>
    </button>
  );
}

function AddOrders({ cycleId, onClose }: { cycleId: string; onClose: () => void }) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const proposal = useQuery({
    queryKey: PROPOSAL_KEY,
    queryFn: purchasingApi.proposal,
    staleTime: 0,
  });
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const chosen = (proposal.data?.orders ?? [])
    .map((order) => order.orderId)
    .filter((id) => !excluded.has(id));
  const add = useMutation({
    mutationFn: () => purchasingApi.addOrders(cycleId, chosen),
    onSuccess: async () => {
      await refresh();
      notify('Pedidos adicionados à lista.');
      onClose();
    },
  });
  return (
    <Sheet
      open
      title="Adicionar pedidos"
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          disabled={add.isPending || chosen.length === 0}
          onClick={() => add.mutate()}
        >
          Adicionar {chosen.length}
        </Button>
      }
    >
      {proposal.data ? (
        <OrderPicker
          orders={proposal.data.orders}
          excluded={excluded}
          onToggle={(id) => setExcluded((current) => toggled(current, id))}
        />
      ) : (
        <QueryState error={proposal.error} onRetry={() => proposal.refetch()} />
      )}
      <FormError message={add.error?.message} />
    </Sheet>
  );
}
