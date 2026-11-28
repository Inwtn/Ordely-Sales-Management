'use client';

import { type FulfillmentStatus, money } from '@ordely/domain';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { FinancialIndicator, FulfillmentIndicator } from '@/components/ui/status-indicator';
import { Units } from '@/components/ui/units';
import { formatDate, formatMoney, normalizeForSearch } from '@/lib/format';
import { OrderTile } from '@/prototype/order-tile';
import { PROTOTYPE_NOW } from '@/prototype/seed';
import { type OrderView, orderView } from '@/prototype/selectors';
import { usePrototype } from '@/prototype/store-provider';

const byStatus = (status: FulfillmentStatus) => (view: OrderView) => view.fulfillment === status;

const filters = {
  all: { label: 'Todos', match: () => true },
  awaiting: { label: 'Aguardando compra', match: byStatus('awaiting_purchase') },
  partial: { label: 'Parciais', match: byStatus('partially_fulfilled') },
  ready: { label: 'Prontos', match: byStatus('ready_for_delivery') },
  balance: {
    label: 'Com saldo',
    match: (view: OrderView) => view.balanceMinor > 0n && view.fulfillment !== 'draft',
  },
};
type Filter = keyof typeof filters;
const filterKeys = Object.keys(filters) as Filter[];

const brl = (minor: bigint) => formatMoney(money(minor, 'BRL'));

const columns =
  'grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-4 md:px-3 xl:grid-cols-[44px_minmax(0,1fr)_170px_150px_140px_110px_110px_16px]';

const isFilter = (value: string | null): value is Filter => value !== null && value in filters;

export default function OrdersPrototypePage() {
  return (
    <Suspense>
      <OrderList />
    </Suspense>
  );
}

function OrderList() {
  const { state } = usePrototype();
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get('filtro');
  const filter: Filter = isFilter(requested) ? requested : 'all';
  const [query, setQuery] = useState(params.get('busca') ?? '');

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`?${next.toString()}`, { scroll: false });
  }

  const views = state.orders.map((order) => orderView(state, order));
  const needle = normalizeForSearch(query);
  const searched = views.filter((view) =>
    normalizeForSearch(`${view.customerName} #${view.order.number}`).includes(needle),
  );
  const visible = searched.filter(filters[filter].match);
  const owing = views.filter(filters.balance.match);
  const receivable = owing.reduce((total, view) => total + view.balanceMinor, 0n);

  return (
    <>
      <Summary
        title="Pedidos"
        figure={views.filter(filters.ready.match).length}
        caption="prontos para entregar"
        stats={[
          { label: 'A receber', value: brl(receivable) },
          { label: 'Com saldo', value: `${owing.length} ped.` },
          { label: 'Aguardando', value: `${views.filter(filters.awaiting.match).length} ped.` },
        ]}
      />

      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 bg-bg px-4 py-2 md:mx-0 md:flex-row md:items-center md:justify-between md:px-0">
        <FilterTabs
          label="Filtrar pedidos"
          value={filter}
          onChange={(value) => setParam('filtro', value)}
          options={filterKeys.map((key) => ({
            value: key,
            label: filters[key].label,
            count: searched.filter(filters[key].match).length,
          }))}
        />
        <SearchField
          label="Cliente ou número"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setParam('busca', event.target.value);
          }}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState>
          <p className="mb-3">Nenhum pedido com esses filtros.</p>
          <Button
            onClick={() => {
              setQuery('');
              router.replace('?', { scroll: false });
            }}
          >
            Limpar filtros
          </Button>
        </EmptyState>
      ) : (
        <>
          <div aria-hidden className={`${columns} hidden pb-1 text-xs text-text-muted xl:grid`}>
            <span>Falta</span>
            <span>Cliente</span>
            <span>Unidades compradas</span>
            <span>Atendimento</span>
            <span>Pagamento</span>
            <span className="text-right">Total</span>
            <span className="text-right">Saldo</span>
          </div>
          <ul className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
            {visible.map((view) => {
              const units = view.items.reduce((total, item) => total + item.quantity, 0);
              const allocated = view.items.reduce(
                (total, item) => total + item.allocatedQuantity,
                0,
              );
              return (
                <li
                  key={view.order.id}
                  className="[contain-intrinsic-size:auto_56px] [content-visibility:auto]"
                >
                  <Link
                    href={`/prototipo/pedidos/${view.order.id}`}
                    className={`${columns} min-h-14 py-2 hover:bg-surface-subtle`}
                  >
                    <OrderTile view={view} />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold md:text-[13px]">
                        {view.customerName}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-text-muted">
                        <span className="font-mono">#{view.order.number}</span>
                        <span className="hidden xl:inline">
                          {formatDate(view.order.confirmedAt, PROTOTYPE_NOW)}
                        </span>
                        <span className="truncate xl:hidden">
                          <FulfillmentIndicator status={view.fulfillment} />
                        </span>
                      </span>
                    </span>
                    <span className="hidden xl:block">
                      <Units label="Unidades compradas" filled={allocated} total={units} />
                    </span>
                    <span className="hidden xl:block">
                      <FulfillmentIndicator status={view.fulfillment} />
                    </span>
                    <span className="hidden xl:block">
                      <FinancialIndicator status={view.financial} />
                    </span>
                    <span className="hidden text-right font-mono text-xs xl:block">
                      <span className="sr-only">Total: </span>
                      {brl(view.totalMinor)}
                    </span>
                    <span className="hidden text-right font-mono text-xs font-semibold xl:block">
                      <span className="sr-only">Saldo: </span>
                      {view.balanceMinor > 0n ? brl(view.balanceMinor) : '—'}
                    </span>
                    <ChevronRight
                      size={16}
                      aria-hidden
                      className="hidden text-text-muted xl:block"
                    />
                    <span className="flex flex-col items-end font-mono text-xs xl:hidden">
                      <span>{brl(view.totalMinor)}</span>
                      <span className="text-text-muted">
                        {view.balanceMinor > 0n ? `falta ${brl(view.balanceMinor)}` : 'pago'}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
