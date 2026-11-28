'use client';

import {
  ChevronRight,
  ClipboardList,
  Home,
  Package,
  Plus,
  Search,
  ShoppingBasket,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';
import { formatMoney } from '@/lib/format';
import { type Filter, filterKeys, filters } from '../purchase-list';
import { PurchaseSheet } from '../purchase-sheet';
import type { PurchaseRow } from '../selectors';
import { type Cycle, missingEstimate, useCycle, waitingCustomers } from './use-cycle';

const nav = [
  { label: 'Painel', icon: Home },
  { label: 'Pedidos', icon: ClipboardList },
  { label: 'Compras', icon: ShoppingBasket, active: true },
  { label: 'Clientes', icon: Users },
  { label: 'Produtos', icon: Package },
];

function Mark() {
  return (
    <span className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
        <rect x="0" y="1" width="20" height="4" fill="var(--accent)" />
        <rect x="0" y="8" width="14" height="4" fill="currentColor" />
        <rect x="0" y="15" width="8" height="4" fill="currentColor" />
      </svg>
      Ordely
    </span>
  );
}

const MAX_PIPS = 12;

/** Uma barra por unidade pedida: preenchida quando já comprada. */
function Units({ row }: { row: PurchaseRow }) {
  const total = Math.min(row.needed, MAX_PIPS);
  const filled = Math.min(row.needed - row.missing, total);
  return (
    <span
      role="img"
      aria-label={`${row.needed - row.missing} de ${row.needed} unidades compradas`}
      className="flex items-center gap-[3px]"
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={`h-4 w-[7px] ${
            index < filled
              ? 'bg-success'
              : row.state === 'unavailable'
                ? 'bg-danger/35'
                : 'bg-border-strong'
          }`}
        />
      ))}
    </span>
  );
}

function CycleBar({ stats }: { stats: Cycle['stats'] }) {
  const open = stats.products - stats.bought - stats.partial - stats.unavailable;
  const segments = [
    { label: 'Comprados', value: stats.bought, color: 'bg-[#2fbf71]' },
    { label: 'Parciais', value: stats.partial, color: 'bg-[#f2a92b]' },
    { label: 'Indisponíveis', value: stats.unavailable, color: 'bg-[#f0564a]' },
    { label: 'A comprar', value: open, color: 'bg-white/20' },
  ];
  return (
    <div>
      <div aria-hidden className="flex h-2.5 gap-0.5">
        {segments.map((segment) => (
          <span key={segment.label} className={segment.color} style={{ flex: segment.value }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/70">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center gap-1.5">
            <span aria-hidden className={`h-2 w-2 ${segment.color}`} />
            {segment.label}{' '}
            <strong className="figure font-medium text-white">{segment.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tile({ row }: { row: PurchaseRow }) {
  const style =
    row.state === 'unavailable'
      ? 'bg-surface-subtle text-danger'
      : row.missing === 0
        ? 'bg-surface-subtle text-success'
        : 'bg-accent text-on-accent';
  return (
    <span
      className={`figure flex h-9 w-11 shrink-0 items-center justify-center rounded-sm text-[18px] font-semibold ${style}`}
    >
      {row.state === 'unavailable' ? '×' : row.missing === 0 ? '✓' : row.missing}
    </span>
  );
}

const Customers = ({ row }: { row: PurchaseRow }) => {
  const waiting = waitingCustomers(row);
  if (waiting.length === 0) return <span className="text-text-muted">Todos atendidos</span>;
  return (
    <>
      {waiting.map((customer, index) => (
        <Fragment key={`${customer.name}-${index}`}>
          {index > 0 ? <span className="text-text-faint"> · </span> : null}
          {customer.name} <span className="figure text-text">{customer.units}</span>
        </Fragment>
      ))}
    </>
  );
};

function Remaining({ row }: { row: PurchaseRow }) {
  if (row.missing === 0) return <>{formatMoney(row.spent)}</>;
  const estimate = missingEstimate(row);
  return <>{estimate ? `≈ ${formatMoney(estimate)}` : 'sem est.'}</>;
}

export function Operacional() {
  const cycle = useCycle();
  const { stats } = cycle;

  return (
    <div className="flex">
      <aside className="sticky top-0 hidden h-dvh w-[208px] shrink-0 flex-col bg-[var(--ink)] p-3 text-white md:flex">
        <div className="px-2 py-2">
          <Mark />
        </div>
        <Link
          href="/prototipo/pedidos/novo"
          className="my-3 flex h-9 items-center justify-center gap-2 rounded-sm bg-accent text-[13px] font-semibold text-on-accent hover:bg-accent-hover"
        >
          <Plus size={16} aria-hidden /> Novo pedido
        </Link>
        <ul className="space-y-0.5">
          {nav.map(({ label, icon: Icon, active }) => (
            <li
              key={label}
              className={`flex h-9 items-center gap-2.5 border-l-2 px-2.5 text-[13px] ${
                active
                  ? 'border-accent bg-white/10 font-semibold'
                  : 'border-transparent text-white/65'
              }`}
            >
              <Icon size={16} aria-hidden /> {label}
            </li>
          ))}
        </ul>
      </aside>

      <div className="min-w-0 flex-1 pb-20 md:pb-6">
        <header className="bg-[var(--ink)] px-4 pb-4 pt-3 text-white md:m-4 md:mb-3 md:rounded-md md:px-6 md:py-5">
          <div className="mb-3 flex items-center justify-between gap-3 md:hidden">
            <Mark />
            <span className="text-xs text-white/60">Ciclo aberto</span>
          </div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-[13px] font-medium text-white/65">
                {cycle.name} · falta comprar
              </h1>
              <p className="flex items-baseline gap-3">
                <span className="figure text-[52px] font-semibold leading-[56px] text-[#ff8a50]">
                  {stats.missingUnits}
                </span>
                <span className="text-[13px] text-white/70">
                  unidades · {stats.pendingProducts} produtos · {stats.waiting} clientes
                </span>
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-px overflow-clip rounded-sm bg-white/15 text-left lg:min-w-[460px]">
              {[
                ['Gasto', formatMoney(stats.spent)],
                ['Ainda vai gastar', `≈ ${formatMoney(stats.remaining)}`],
                ['Estimado total', `≈ ${formatMoney(stats.estimated)}`],
              ].map(([label, value]) => (
                <div key={label} className="bg-[var(--ink)] px-2 py-1 md:px-3">
                  <dt className="text-[11px] text-white/60">{label}</dt>
                  <dd className="figure text-[12px] md:text-[16px]">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="mt-4">
            <CycleBar stats={stats} />
          </div>
        </header>

        <div className="sticky top-0 z-10 flex flex-col gap-2 bg-bg px-4 py-2 md:flex-row md:items-center md:justify-between">
          <div role="group" aria-label="Filtros" className="flex gap-1 overflow-x-auto">
            {filterKeys.map((key: Filter) => (
              <button
                key={key}
                type="button"
                aria-pressed={cycle.filter === key}
                onClick={() => cycle.setFilter(key)}
                className={`flex h-9 shrink-0 items-center gap-2 rounded-sm px-3 text-[13px] font-medium md:h-8 ${
                  cycle.filter === key
                    ? 'bg-[var(--ink)] text-white'
                    : 'bg-surface text-text-muted ring-1 ring-border'
                }`}
              >
                {filters[key].label}
                <span className="figure text-xs">{cycle.count(key)}</span>
              </button>
            ))}
          </div>
          <label className="relative flex items-center md:w-72">
            <Search size={16} aria-hidden className="absolute left-3 text-text-muted" />
            <input
              aria-label="Buscar produto, SKU ou cliente"
              placeholder="Produto, SKU ou cliente"
              value={cycle.query}
              onChange={(event) => cycle.setQuery(event.target.value)}
              className="h-10 w-full rounded-sm border border-border-strong bg-surface pl-9 pr-3 text-[16px] md:h-8 md:text-[13px]"
            />
          </label>
        </div>

        <div className="md:px-4">
          {cycle.groups.map((group) => (
            <section key={group.category} className="mb-3">
              <h2 className="flex items-center justify-between px-4 py-1.5 text-xs font-bold text-text-muted md:px-1">
                {group.category}
                <span className="figure font-normal">{group.rows.length}</span>
              </h2>
              <ul className="divide-y divide-border border-y border-border bg-surface md:rounded-md md:border">
                {group.rows.map((row) => (
                  <li key={row.product.id}>
                    <button
                      type="button"
                      onClick={() => cycle.select(row.product.id)}
                      className="grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-left hover:bg-surface-subtle md:px-3 xl:grid-cols-[44px_minmax(0,1fr)_200px_110px_110px_16px]"
                    >
                      <Tile row={row} />
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-[15px] font-semibold leading-5 md:text-[13px]">
                          {row.product.name}
                          <span className="figure ml-2 hidden text-[11px] font-normal text-text-muted md:inline">
                            {row.product.sku}
                          </span>
                        </span>
                        <span className="block truncate text-xs text-text-muted">
                          <Customers row={row} />
                        </span>
                      </span>
                      <span className="hidden xl:block">
                        <Units row={row} />
                      </span>
                      <span className="figure hidden text-right text-[12px] text-text-muted xl:block">
                        <Remaining row={row} />
                      </span>
                      <span className="figure flex flex-col items-end gap-1 text-right text-[12px]">
                        <span className="xl:hidden">
                          <Units row={row} />
                        </span>
                        <span className="text-text-muted xl:hidden">
                          <Remaining row={row} />
                        </span>
                        <span className="hidden xl:block">
                          {row.bought > 0 ? formatMoney(row.spent) : '—'}
                        </span>
                      </span>
                      <ChevronRight
                        size={16}
                        aria-hidden
                        className="hidden text-text-muted xl:block"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {cycle.visibleCount === 0 ? (
            <p className="px-4 py-10 text-center text-text-muted">
              Nenhum produto com esses filtros.
            </p>
          ) : null}
        </div>
      </div>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 bg-[var(--ink)] pb-[env(safe-area-inset-bottom)] text-[11px] text-white/65 md:hidden"
      >
        {nav.slice(0, 2).map(({ label, icon: Icon }) => (
          <span key={label} className="flex h-14 flex-col items-center justify-center gap-0.5">
            <Icon size={20} aria-hidden /> {label}
          </span>
        ))}
        <Link
          href="/prototipo/pedidos/novo"
          aria-label="Novo pedido"
          className="flex h-14 items-center justify-center bg-accent text-on-accent"
        >
          <Plus size={24} aria-hidden />
        </Link>
        {nav.slice(2, 4).map(({ label, icon: Icon, active }) => (
          <span
            key={label}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 ${active ? 'font-semibold text-white' : ''}`}
          >
            <Icon size={20} aria-hidden /> {label}
          </span>
        ))}
      </nav>

      <PurchaseSheet row={cycle.selected} onClose={() => cycle.select(null)} />
    </div>
  );
}
