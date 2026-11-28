'use client';

import { sum } from '@ordely/domain';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useState } from 'react';
import { EmptyState, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { Fraction } from '@/components/ui/fraction';
import { AcquisitionIndicator } from '@/components/ui/status-indicator';
import { formatMoney, normalizeForSearch } from '@/lib/format';
import { PurchaseSheet } from './purchase-sheet';
import { BASE_CURRENCY, type PurchaseRow, purchaseRows } from './selectors';
import { usePrototype } from './store-provider';

export const filters = {
  all: { label: 'Todos', match: () => true },
  missing: {
    label: 'Falta comprar',
    match: (row: PurchaseRow) => row.missing > 0 && row.state !== 'unavailable',
  },
  partial: { label: 'Parcial', match: (row: PurchaseRow) => row.state === 'partially_bought' },
  bought: { label: 'Comprado', match: (row: PurchaseRow) => row.state === 'bought' },
  unavailable: { label: 'Indisponível', match: (row: PurchaseRow) => row.state === 'unavailable' },
} as const;

export type Filter = keyof typeof filters;
export const filterKeys: Filter[] = ['missing', 'partial', 'bought', 'unavailable', 'all'];

const isFilter = (value: string | null): value is Filter => value !== null && value in filters;

export function PurchaseList() {
  const { state } = usePrototype();
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get('filtro');
  const filter: Filter = isFilter(requested) ? requested : 'missing';
  const [query, setQuery] = useState(params.get('busca') ?? '');
  const [expanded, setExpanded] = useState<string[]>([]);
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

  const estimated = sum(
    rows.flatMap((row) => (row.estimated ? [row.estimated] : [])),
    BASE_CURRENCY,
  );
  const spent = sum(
    rows.map((row) => row.spent),
    BASE_CURRENCY,
  );
  const withoutEstimate = rows.filter((row) => !row.estimated).length;
  const done = rows.filter((row) => row.state === 'bought').length;

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`?${next.toString()}`, { scroll: false });
  }

  const toggle = (id: string) =>
    setExpanded((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  return (
    <>
      <PageHeader title={state.cycleName}>
        <span className="text-xs text-text-muted">Ciclo aberto</span>
      </PageHeader>

      <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1 border-y border-border py-2 md:mb-5 md:flex md:gap-12 md:py-3">
        <div className="col-span-2 flex items-baseline justify-between gap-3 md:block">
          <dt className="text-xs text-text-muted">Produtos comprados</dt>
          <dd className="text-[18px] font-medium leading-7 md:text-[28px] md:leading-8">
            {done}
            <span className="text-text-muted"> de {rows.length}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">Estimado</dt>
          <dd className="text-[22px] leading-8 text-text-muted md:text-[28px]">
            ≈ {formatMoney(estimated)}
          </dd>
          {withoutEstimate > 0 ? (
            <dd className="text-xs text-warning">{withoutEstimate} sem estimativa</dd>
          ) : null}
        </div>
        <div>
          <dt className="text-xs text-text-muted">Gasto</dt>
          <dd className="text-[22px] font-medium leading-8 md:text-[28px]">{formatMoney(spent)}</dd>
        </div>
      </dl>

      <div className="mb-3 flex flex-col gap-3 md:flex-row-reverse md:items-center md:justify-between">
        <label className="relative flex items-center md:w-72">
          <Search size={16} aria-hidden className="absolute left-3 text-text-faint" />
          <Input
            aria-label="Buscar produto, SKU ou cliente"
            placeholder="Produto, SKU ou cliente"
            className="pl-9"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setParam('busca', event.target.value);
            }}
          />
        </label>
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
      </div>

      {visible.length === 0 ? (
        <EmptyState>
          Nenhum produto com esses filtros.
          <Button
            variant="ghost"
            className="ml-2 text-accent"
            onClick={() => {
              setQuery('');
              router.replace('?filtro=all', { scroll: false });
            }}
          >
            Limpar filtros
          </Button>
        </EmptyState>
      ) : null}

      {/* Mobile: lista em duas linhas; tocar abre o registro de compra. */}
      <div className="-mx-4 md:hidden">
        {groups.map((group) => (
          <section key={group.category} aria-label={group.category}>
            <h2 className="bg-surface-subtle px-4 py-1.5 text-xs font-medium text-text-muted">
              {group.category}
            </h2>
            <ul className="divide-y divide-border bg-surface">
              {group.rows.map((row) => (
                <li key={row.product.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(row.product.id)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left"
                  >
                    <MissingBadge row={row} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[16px] leading-5">{row.product.name}</span>
                      <span className="block truncate text-xs text-text-muted">
                        {row.linked.map((link) => link.customerName.split(' ')[0]).join(', ') ||
                          'Sem pedidos'}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className="text-[13px]">
                        {row.bought > 0 ? (
                          formatMoney(row.spent)
                        ) : (
                          <span className="text-text-muted">
                            {row.estimated ? `≈ ${formatMoney(row.estimated)}` : 'sem estimativa'}
                          </span>
                        )}
                      </span>
                      <AcquisitionIndicator state={row.state} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="hidden overflow-clip rounded-md border border-border bg-surface md:block">
        {groups.length > 0 ? (
          <table className="w-full border-collapse text-[13px]">
            <thead className="sticky top-0 z-10 bg-surface text-xs text-text-muted">
              <tr className="*:border-b *:border-border *:px-3 *:py-2 *:font-medium">
                <th className="w-8">
                  <span className="sr-only">Expandir</span>
                </th>
                <th className="text-left">Produto</th>
                <th className="w-20 text-right">Falta</th>
                <th className="w-28 text-right">Comprado</th>
                <th className="w-32 text-right">Estimado</th>
                <th className="w-32 text-right">Gasto</th>
                <th className="w-32 text-left">Situação</th>
                <th className="w-24">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <Fragment key={group.category}>
                  <tr>
                    <th
                      colSpan={8}
                      scope="colgroup"
                      className="bg-surface-subtle px-3 py-1.5 text-left text-xs font-medium text-text-muted"
                    >
                      {group.category}
                    </th>
                  </tr>
                  {group.rows.map((row) => {
                    const open = expanded.includes(row.product.id);
                    const Chevron = open ? ChevronDown : ChevronRight;
                    return (
                      <Fragment key={row.product.id}>
                        <tr
                          onClick={() => toggle(row.product.id)}
                          className="h-10 cursor-pointer border-b border-border *:px-3 hover:bg-surface-subtle"
                        >
                          <td>
                            <button
                              type="button"
                              aria-expanded={open}
                              aria-label={`Pedidos de ${row.product.name}`}
                              className="flex h-6 w-6 items-center justify-center text-text-muted"
                            >
                              <Chevron size={16} aria-hidden />
                            </button>
                          </td>
                          <td>
                            {row.product.name}
                            <span className="ml-2 font-mono text-xs text-text-muted">
                              {row.product.sku}
                            </span>
                          </td>
                          <td className="text-right text-[16px] font-semibold">
                            {row.missing > 0 ? (
                              row.missing
                            ) : (
                              <span className="text-text-muted">—</span>
                            )}
                          </td>
                          <td className="text-right">
                            <Fraction
                              label="Comprado"
                              value={row.needed - row.missing}
                              total={row.needed}
                            />
                            {row.excess > 0 ? (
                              <span className="ml-1 text-xs text-text-muted">+{row.excess}</span>
                            ) : null}
                          </td>
                          <td className="text-right text-text-muted">
                            {row.estimated ? `≈ ${formatMoney(row.estimated)}` : '—'}
                          </td>
                          <td className="text-right">
                            {row.bought > 0 ? (
                              formatMoney(row.spent)
                            ) : (
                              <span className="text-text-muted">—</span>
                            )}
                          </td>
                          <td>
                            <AcquisitionIndicator state={row.state} />
                          </td>
                          <td className="text-right">
                            <Button
                              className="h-7! md:h-7!"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelected(row.product.id);
                              }}
                            >
                              Registrar
                            </Button>
                          </td>
                        </tr>
                        {open
                          ? row.linked.map((link) => (
                              <tr
                                key={link.itemId}
                                className="h-8 border-b border-border bg-bg text-text-muted *:px-3"
                              >
                                <td />
                                <td>
                                  <Link
                                    href={`/prototipo/pedidos/${link.orderId}`}
                                    className="hover:text-accent"
                                  >
                                    {link.customerName}
                                    <span className="ml-2 font-mono text-xs">
                                      #{link.orderNumber}
                                    </span>
                                  </Link>
                                </td>
                                <td className="text-right">
                                  {link.quantity - link.allocated || '—'}
                                </td>
                                <td className="text-right">
                                  <Fraction
                                    label="Alocado"
                                    value={link.allocated}
                                    total={link.quantity}
                                  />
                                </td>
                                <td colSpan={4} />
                              </tr>
                            ))
                          : null}
                      </Fragment>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>

      <PurchaseSheet
        row={rows.find((row) => row.product.id === selected) ?? null}
        onClose={() => setSelected(null)}
      />
    </>
  );
}

function MissingBadge({ row }: { row: PurchaseRow }) {
  return (
    <span className="flex w-10 shrink-0 flex-col items-center">
      <span
        className={`text-[22px] font-semibold leading-7 ${row.missing > 0 ? '' : 'text-text-muted'}`}
      >
        {row.missing}
      </span>
      <span className="text-[11px] leading-3 text-text-muted">de {row.needed}</span>
    </span>
  );
}
