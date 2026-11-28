'use client';

import { type Money, convert, money, parseExchangeRate, sum } from '@ordely/domain';
import { ChevronRight } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { Tile } from '@/components/ui/tile';
import { Units } from '@/components/ui/units';
import { formatMoney, normalizeForSearch } from '@/lib/format';
import { type Filter, filterKeys, filters, isFilter } from './purchase-filters';
import { PurchaseSheet } from './purchase-sheet';
import { BASE_CURRENCY, type PurchaseRow, SUGGESTED_USD_RATE, purchaseRows } from './selectors';
import { usePrototype } from './store-provider';

const columns =
  'grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-4 md:px-3 xl:grid-cols-[44px_minmax(0,1fr)_180px_130px_120px_16px]';

/** Estimativa só do que ainda falta comprar. */
function missingEstimate(row: PurchaseRow): Money | null {
  const cost = row.product.estimatedCostUsdMinor;
  if (cost === null) return null;
  return convert(
    money(cost * BigInt(row.missing), 'USD'),
    BASE_CURRENCY,
    parseExchangeRate(SUGGESTED_USD_RATE),
  );
}

const waiting = (row: PurchaseRow) =>
  row.linked
    .filter((link) => link.quantity > link.allocated)
    .map((link) => ({
      id: link.itemId,
      name: link.customerName.split(' ')[0] ?? link.customerName,
      units: link.quantity - link.allocated,
    }));

export function PurchaseList() {
  const { state } = usePrototype();
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get('filtro');
  const filter: Filter = isFilter(requested) ? requested : 'missing';
  const [query, setQuery] = useState(params.get('busca') ?? '');
  const [selected, setSelected] = useState<string | null>(null);

  const rows = purchaseRows(state);
  const needle = normalizeForSearch(query);
  const searched = rows.filter((row) =>
    normalizeForSearch(
      [row.product.name, row.product.sku, ...row.linked.map((link) => link.customerName)].join(' '),
    ).includes(needle),
  );
  const visible = searched.filter(filters[filter].match);
  const groups = [...new Set(visible.map((row) => row.product.category))].map((category) => ({
    category,
    rows: visible.filter((row) => row.product.category === category),
  }));

  const pending = rows.filter(filters.missing.match);
  const missingUnits = pending.reduce((units, row) => units + row.missing, 0);
  const customers = new Set(pending.flatMap((row) => waiting(row).map((c) => c.name))).size;
  const total = (values: (Money | null)[]) =>
    sum(
      values.filter((value): value is Money => value !== null),
      BASE_CURRENCY,
    );
  const withoutEstimate = pending.filter((row) => !row.product.estimatedCostUsdMinor).length;

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`?${next.toString()}`, { scroll: false });
  }

  return (
    <>
      <Summary
        title={state.cycleName}
        aside="Ciclo aberto"
        figure={missingUnits}
        caption={`${missingUnits === 1 ? 'unidade falta' : 'unidades faltam'} · ${pending.length} produtos · ${customers} clientes`}
        stats={[
          { label: 'Gasto', value: formatMoney(total(rows.map((row) => row.spent))) },
          {
            label: 'Ainda vai gastar',
            value: `≈ ${formatMoney(total(pending.map(missingEstimate)))}`,
          },
          { label: 'Sem estimativa', value: `${withoutEstimate} prod.` },
        ]}
      >
        <CycleProgress rows={rows} />
      </Summary>

      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 bg-bg px-4 py-2 md:mx-0 md:flex-row md:items-center md:justify-between md:px-0">
        <FilterTabs
          label="Filtrar por situação"
          value={filter}
          onChange={(value) => setParam('filtro', value)}
          options={filterKeys.map((key) => ({
            value: key,
            label: filters[key].label,
            count: searched.filter(filters[key].match).length,
          }))}
        />
        <SearchField
          label="Produto, SKU ou cliente"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setParam('busca', event.target.value);
          }}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState>
          <p className="mb-3">Nenhum produto com esses filtros.</p>
          <Button
            onClick={() => {
              setQuery('');
              router.replace('?filtro=all', { scroll: false });
            }}
          >
            Limpar filtros
          </Button>
        </EmptyState>
      ) : (
        <div aria-hidden className={`${columns} hidden pb-1 text-xs text-text-muted xl:grid`}>
          <span>Falta</span>
          <span>Produto e quem espera</span>
          <span>Unidades compradas</span>
          <span className="text-right">A gastar</span>
          <span className="text-right">Gasto</span>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.category} className="mb-3">
          <h2 className="flex items-center justify-between py-1.5 text-xs font-bold text-text-muted md:px-1">
            {group.category}
            <span className="font-mono font-normal">{group.rows.length}</span>
          </h2>
          <ul className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
            {group.rows.map((row) => (
              <li
                key={row.product.id}
                className="[contain-intrinsic-size:auto_56px] [content-visibility:auto]"
              >
                <button
                  type="button"
                  onClick={() => setSelected(row.product.id)}
                  className={`${columns} min-h-14 w-full py-2 text-left hover:bg-surface-subtle`}
                >
                  <Tile
                    state={
                      row.state === 'unavailable'
                        ? 'unavailable'
                        : row.missing === 0
                          ? 'done'
                          : 'pending'
                    }
                    count={row.missing}
                    label={
                      row.state === 'unavailable'
                        ? 'Indisponível'
                        : row.missing === 0
                          ? 'Comprado'
                          : `Faltam ${row.missing}`
                    }
                  />
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-[15px] font-semibold leading-5 md:text-[13px]">
                      {row.product.name}
                      <span
                        translate="no"
                        className="ml-2 hidden font-mono text-[11px] font-normal text-text-muted md:inline"
                      >
                        {row.product.sku}
                      </span>
                    </span>
                    <span className="block truncate text-xs text-text-muted">
                      {waiting(row).map((customer, index) => (
                        <Fragment key={customer.id}>
                          {index > 0 ? ' · ' : null}
                          {customer.name}{' '}
                          <span className="font-mono text-text">{customer.units}</span>
                        </Fragment>
                      ))}
                      {waiting(row).length === 0 ? 'Todos atendidos' : null}
                    </span>
                  </span>
                  <span className="hidden xl:block">
                    <RowUnits row={row} />
                  </span>
                  <span className="hidden text-right font-mono text-xs text-text-muted xl:block">
                    <span className="sr-only">A gastar: </span>
                    {row.missing > 0 ? <Estimate row={row} /> : '—'}
                  </span>
                  <span className="hidden text-right font-mono text-xs xl:block">
                    <span className="sr-only">Gasto: </span>
                    {row.bought > 0 ? formatMoney(row.spent) : '—'}
                  </span>
                  <ChevronRight size={16} aria-hidden className="hidden text-text-muted xl:block" />
                  <span className="flex flex-col items-end gap-1 font-mono text-xs xl:hidden">
                    <RowUnits row={row} />
                    <span className="text-text-muted">
                      {row.missing > 0 ? <Estimate row={row} /> : formatMoney(row.spent)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <PurchaseSheet
        row={rows.find((row) => row.product.id === selected) ?? null}
        onClose={() => setSelected(null)}
      />
    </>
  );
}

function Estimate({ row }: { row: PurchaseRow }) {
  const estimate = missingEstimate(row);
  return <>{estimate ? `≈ ${formatMoney(estimate)}` : 'sem estimativa'}</>;
}

function RowUnits({ row }: { row: PurchaseRow }) {
  return (
    <Units
      label="Unidades compradas"
      filled={row.needed - row.missing}
      total={row.needed}
      unavailable={row.state === 'unavailable'}
    />
  );
}

function CycleProgress({ rows }: { rows: PurchaseRow[] }) {
  const count = (state: PurchaseRow['state']) => rows.filter((row) => row.state === state).length;
  const segments = [
    { label: 'Comprados', value: count('bought'), color: 'bg-success' },
    { label: 'Parciais', value: count('partially_bought'), color: 'bg-warning' },
    { label: 'Indisponíveis', value: count('unavailable'), color: 'bg-danger' },
    { label: 'A comprar', value: count('not_bought'), color: 'bg-border-strong' },
  ];
  return (
    <div className="mt-3">
      <div aria-hidden className="flex h-2 gap-0.5">
        {segments.map((segment) => (
          <span key={segment.label} className={segment.color} style={{ flex: segment.value }} />
        ))}
      </div>
      <ul className="sr-only mt-2 gap-x-4 text-xs text-text-muted md:not-sr-only md:mt-2 md:flex">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center gap-1.5">
            <span aria-hidden className={`h-2 w-2 ${segment.color}`} />
            {segment.label} <span className="font-mono text-text">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
