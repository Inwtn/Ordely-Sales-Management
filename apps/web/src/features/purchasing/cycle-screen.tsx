'use client';

import type { CycleDto, CycleRowDto } from '@ordely/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { Actions } from '@/components/ui/actions';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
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
import { ShareSheet } from '@/features/orders/share-sheet';
import { cycleResultKey, resultsApi } from '@/features/results/api';
import { CycleResultSection } from '@/features/results/cycle-result';
import { ExpenseSheet } from '@/features/results/expense-sheet';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { downloadCsv } from '@/lib/csv';
import { PROPOSAL_KEY, cycleKey, purchasingApi } from './api';
import { cycleCsv } from './csv';
import { CycleOrders, CyclePurchases } from './cycle-tables';
import {
  LIST_FILTERS,
  type ListFilter,
  STATE_LABELS,
  byCategory,
  matchesSearch,
  missingText,
  waitingFor,
} from './list-logic';
import { OrderPicker, toggled } from './order-picker';
import { PrintList } from './print-list';
import { ProductSheet } from './product-sheet';
import { ProductPurchaseSheet } from './purchase-sheet';
import { useRefreshPurchasing } from './refresh';

type Panel =
  | { productId: string; purchaseId?: string }
  | 'orders'
  | 'other'
  | 'share'
  | 'expense'
  | 'orderList'
  | 'purchaseList'
  | null;

type View = 'products' | 'orders' | 'purchases';
const VIEWS: Record<View, string> = {
  products: 'Produtos',
  orders: 'Pedidos',
  purchases: 'Compras feitas',
};

export function CycleScreen({ id }: { id: string }) {
  const cycle = useQuery({ queryKey: cycleKey(id), queryFn: () => purchasingApi.cycle(id) });
  if (cycle.data) return <CycleView cycle={cycle.data} />;
  return cycle.error ? (
    <QueryState error={cycle.error} onRetry={() => cycle.refetch()} />
  ) : (
    <ListSkeleton />
  );
}

function CycleView({ cycle }: { cycle: CycleDto }) {
  const { organization } = useSession();
  const base = asCurrency(organization.baseCurrency);
  const amount = amountIn(base);
  const notify = useToast();
  const ask = useConfirm();
  const refresh = useRefreshPurchasing();
  const { params, set, search, setSearch, term } = useFilters();
  const searchRef = useSearchShortcut();
  const [panel, setPanel] = useState<Panel>(null);
  const [view, setView] = useState<View>('products');
  const open = cycle.status === 'open';
  const result = useQuery({
    queryKey: cycleResultKey(cycle.id),
    queryFn: () => resultsApi.cycle(cycle.id),
  });
  const ordersTotal = cycle.orders.reduce((sum, order) => sum + BigInt(order.totalMinor), 0n);
  const fix = open
    ? (productId: string, purchaseId: string) => setPanel({ productId, purchaseId })
    : undefined;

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

  const askToClose = async () => {
    const sure = await ask({
      title: 'Fechar a lista?',
      text: 'O que faltar volta a ficar livre para a próxima, e esta não muda mais.',
      confirm: 'Fechar lista',
    });
    if (sure) close.mutate();
  };
  // No cabeçalho, para o primeiro produto continuar aparecendo cedo no celular.
  const actions = (
    <Actions
      actions={[
        // No desktop, os pedidos e as compras são abas.
        { label: 'Pedidos na lista', phoneOnly: true, onSelect: () => setPanel('orderList') },
        { label: 'Compras feitas', phoneOnly: true, onSelect: () => setPanel('purchaseList') },
        open && { label: 'Comprar outro produto', onSelect: () => setPanel('other') },
        { label: 'Exportar CSV', onSelect: () => downloadCsv(cycle.name, cycleCsv(cycle, base)) },
        { label: 'Imprimir', onSelect: () => window.print() },
        { label: 'Compartilhar', onSelect: () => setPanel('share') },
        open && { label: 'Despesa', disabled: !result.data, onSelect: () => setPanel('expense') },
        open && {
          label: 'Fechar lista',
          disabled: close.isPending,
          onSelect: () => void askToClose(),
        },
      ]}
    />
  );

  return (
    <>
      <div className="print:hidden">
        <Summary
          title={cycle.name}
          back={{ href: '/compras', label: 'Compras' }}
          aside={actions}
          description={open ? 'Lista aberta' : 'Lista fechada'}
          figure={cycle.missingUnits}
          caption={cycle.missingUnits === 1 ? 'unidade falta' : 'unidades faltam'}
          stats={[
            { label: 'Gasto', value: amount(cycle.spentMinor) },
            { label: 'Falta gastar', value: `≈ ${amount(cycle.remainingEstimateMinor)}` },
            { label: 'Sem estimativa', value: `${cycle.productsWithoutEstimate} prod.` },
            { label: 'Pedidos na lista', value: amount(String(ordersTotal)), wide: true },
            {
              label: 'Despesas',
              value: result.data ? amount(result.data.expensesMinor) : '–',
              wide: true,
            },
          ]}
        >
          {cycle.neededUnits > 0 ? (
            <progress
              aria-label={`${covered} de ${cycle.neededUnits} unidades compradas`}
              className="cycle-progress mt-2.5 md:mt-4"
              max={cycle.neededUnits}
              value={covered}
            />
          ) : null}
        </Summary>

        {/* No desktop, abas; no celular, as outras visões abrem em folhas, pelo menu. */}
        <div
          role="group"
          aria-label="Ver"
          className="mb-3 hidden gap-5 border-b border-border md:flex"
        >
          {(Object.keys(VIEWS) as View[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={`h-10 border-b-2 text-[13px] -outline-offset-2 ${
                view === value
                  ? 'border-accent font-semibold text-text'
                  : 'border-transparent text-text-muted hover:text-text'
              }`}
            >
              {VIEWS[value]}
            </button>
          ))}
        </div>
        {view === 'orders' ? <CycleOrders orders={cycle.orders} amount={amount} /> : null}
        {view === 'purchases' ? <CyclePurchases cycle={cycle} amount={amount} onFix={fix} /> : null}

        <div className={view === 'products' ? '' : 'hidden'}>
          <div className="mb-1 flex flex-col gap-2 md:mb-4">
            <SearchField
              ref={searchRef}
              label="Produto, SKU ou cliente"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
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
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-accent-subtle px-4 py-3">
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
                <h2 className="px-1 py-1 text-[13px] font-semibold text-text-muted md:py-2">
                  {category} <span className="font-mono font-normal">{rows.length}</span>
                </h2>
                <ul className="mb-3 divide-y divide-border border-y border-border-strong">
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
        </div>
        <CycleResultSection cycleId={cycle.id} base={base} open={open} />
      </div>

      <PrintList cycle={cycle} />

      {selected ? (
        <ProductSheet
          key={selected.productId}
          cycle={cycle}
          row={selected}
          base={base}
          fixing={typeof panel === 'object' ? panel?.purchaseId : undefined}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {panel === 'share' ? (
        <ShareSheet
          title="Compartilhar a lista"
          text={missingText(cycle)}
          phone={null}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {panel === 'expense' && result.data ? (
        <ExpenseSheet
          cycleId={cycle.id}
          base={base}
          rates={result.data.suggestedRates}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {panel === 'orderList' ? (
        <Sheet open title="Pedidos na lista" onClose={() => setPanel(null)}>
          <CycleOrders orders={cycle.orders} amount={amount} />
        </Sheet>
      ) : null}
      {panel === 'purchaseList' ? (
        <Sheet open title="Compras feitas" onClose={() => setPanel(null)}>
          <CyclePurchases cycle={cycle} amount={amount} onFix={fix} />
        </Sheet>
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
      className="flex min-h-16 w-full items-center gap-3 py-2.5 text-left hover:bg-surface-subtle"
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
        <span className="line-clamp-2 text-[15px] font-semibold leading-5 md:text-[14px]">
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
