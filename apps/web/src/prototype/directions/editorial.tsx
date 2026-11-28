'use client';

import { ClipboardList, Home, Plus, Search, ShoppingBasket, Users } from 'lucide-react';
import Link from 'next/link';
import { formatMoney } from '@/lib/format';
import { type Filter, filterKeys, filters } from '../purchase-list';
import { PurchaseSheet } from '../purchase-sheet';
import type { PurchaseRow } from '../selectors';
import { missingEstimate, useCycle, waitingCustomers } from './use-cycle';

const nav = [
  { label: 'Painel', icon: Home },
  { label: 'Pedidos', icon: ClipboardList },
  { label: 'Compras', icon: ShoppingBasket, active: true },
  { label: 'Clientes', icon: Users },
];

function Mark() {
  return (
    <span className="display text-[28px] font-semibold leading-none">
      Ordely<span className="text-accent">.</span>
    </span>
  );
}

const slug = (text: string) => text.normalize('NFD').replace(/\W/g, '').toLowerCase();

function Line({ row, onSelect }: { row: PurchaseRow; onSelect: () => void }) {
  const waiting = waitingCustomers(row);
  const unavailable = row.state === 'unavailable';
  const done = row.missing === 0;
  const estimate = missingEstimate(row);

  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        className="group grid w-full grid-cols-[52px_minmax(0,1fr)_auto] items-baseline gap-x-3 py-4 text-left md:grid-cols-[72px_minmax(0,1fr)_160px] md:gap-x-5"
      >
        <span
          className={`display text-right text-[44px] leading-none md:text-[56px] ${
            done || unavailable ? 'text-text-muted' : 'text-accent'
          }`}
        >
          {done ? '0' : row.missing}
        </span>
        <span className="min-w-0">
          <span
            className={`display block text-[20px] leading-6 group-hover:text-accent md:text-[24px] md:leading-7 ${
              unavailable ? 'line-through decoration-danger' : ''
            }`}
          >
            {row.product.name}
          </span>
          <span className="mt-1 block text-[14px] text-text-muted">
            {unavailable ? <span className="font-semibold text-danger">Indisponível. </span> : null}
            {done
              ? 'Todos os pedidos atendidos'
              : `para ${waiting.map((c) => `${c.name} (${c.units})`).join(', ')}`}
          </span>
        </span>
        <span className="text-right">
          <span className="block text-[15px] font-semibold">
            {done ? formatMoney(row.spent) : estimate ? `≈ ${formatMoney(estimate)}` : '—'}
          </span>
          <span className="block text-xs text-text-muted">
            {done
              ? 'gasto'
              : row.bought > 0
                ? `${row.needed - row.missing} de ${row.needed} comprados`
                : estimate
                  ? 'estimado'
                  : 'sem estimativa'}
          </span>
        </span>
      </button>
    </li>
  );
}

export function Editorial() {
  const cycle = useCycle();
  const { stats } = cycle;

  return (
    <div className="pb-20 md:pb-12">
      <div className="mx-auto max-w-[1080px] px-4 md:px-8">
        <div className="flex h-16 items-center justify-between gap-6 border-b border-border-strong">
          <Mark />
          <ul className="mr-auto hidden gap-6 pl-6 text-[15px] md:flex">
            {nav.map(({ label, active }) => (
              <li
                key={label}
                className={
                  active
                    ? 'font-semibold underline decoration-accent decoration-2 underline-offset-8'
                    : 'text-text-muted'
                }
              >
                {label}
              </li>
            ))}
          </ul>
          <Link
            href="/prototipo/pedidos/novo"
            className="flex h-10 items-center gap-2 bg-accent px-4 text-[14px] font-semibold text-on-accent hover:bg-accent-hover"
          >
            <Plus size={16} aria-hidden /> Novo pedido
          </Link>
        </div>
        <div aria-hidden className="mt-[3px] border-t border-border-strong" />

        <header className="grid gap-6 py-6 md:grid-cols-[minmax(0,1fr)_320px] md:gap-12 md:py-10">
          <div>
            <p className="mb-2 text-[14px] text-text-muted">Lista de compras · ciclo aberto</p>
            <h1 className="display text-[52px] font-medium leading-[0.95] md:text-[84px]">
              {cycle.name}
            </h1>
            <p className="display mt-4 max-w-[22em] text-[22px] leading-[30px] md:text-[28px] md:leading-9">
              Faltam <em className="text-accent">{stats.missingUnits} unidades</em> de{' '}
              {stats.pendingProducts} produtos, esperadas por {stats.waiting} clientes.
            </p>
          </div>
          <dl className="self-end border-t border-border-strong text-[15px]">
            {[
              ['Gasto até agora', formatMoney(stats.spent)],
              ['Falta gastar, estimado', `≈ ${formatMoney(stats.remaining)}`],
              ['Estimativa do ciclo', `≈ ${formatMoney(stats.estimated)}`],
              ['Produtos comprados', `${stats.bought} de ${stats.products}`],
            ].map(([label, value], index) => (
              <div
                key={label}
                className={`items-baseline justify-between gap-3 border-b border-border py-2 ${
                  index < 2 ? 'flex' : 'hidden md:flex'
                }`}
              >
                <dt className="text-text-muted">{label}</dt>
                <dd className="display text-[22px]">{value}</dd>
              </div>
            ))}
          </dl>
        </header>

        <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 border-y border-border-strong bg-bg px-4 py-2 md:mx-0 md:flex-row md:items-center md:justify-between md:px-0">
          <div role="group" aria-label="Filtros" className="flex gap-5 overflow-x-auto">
            {filterKeys.map((key: Filter) => (
              <button
                key={key}
                type="button"
                aria-pressed={cycle.filter === key}
                onClick={() => cycle.setFilter(key)}
                className={`h-10 shrink-0 border-b-[3px] text-[14px] ${
                  cycle.filter === key
                    ? 'border-accent font-semibold'
                    : 'border-transparent text-text-muted'
                }`}
              >
                {filters[key].label} <sup className="text-[11px]">{cycle.count(key)}</sup>
              </button>
            ))}
          </div>
          <label className="relative flex items-center md:w-64">
            <Search size={16} aria-hidden className="absolute left-0 text-text-muted" />
            <input
              aria-label="Buscar produto ou cliente"
              placeholder="Buscar produto ou cliente"
              value={cycle.query}
              onChange={(event) => cycle.setQuery(event.target.value)}
              className="h-10 w-full border-b border-border bg-transparent pl-6 text-[16px] placeholder:text-text-muted md:text-[14px]"
            />
          </label>
        </div>

        <div className="md:grid md:grid-cols-[180px_minmax(0,1fr)] md:gap-10">
          <nav aria-label="Categorias" className="hidden md:block">
            <ul className="sticky top-20 pt-8 text-[14px]">
              {cycle.groups.map((group) => (
                <li key={group.category}>
                  <a
                    href={`#${slug(group.category)}`}
                    className="flex justify-between border-b border-border py-2 hover:text-accent"
                  >
                    {group.category}
                    <span className="text-text-muted">{group.rows.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            {cycle.groups.map((group) => (
              <section key={group.category} id={slug(group.category)} className="scroll-mt-24 pt-8">
                <h2 className="display border-b border-border-strong pb-1 text-[28px] italic">
                  {group.category}
                </h2>
                <ul className="divide-y divide-border">
                  {group.rows.map((row) => (
                    <Line
                      key={row.product.id}
                      row={row}
                      onSelect={() => cycle.select(row.product.id)}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {cycle.visibleCount === 0 ? (
              <p className="display py-12 text-[22px] italic text-text-muted">
                Nenhum produto com esses filtros.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border-strong bg-bg pb-[env(safe-area-inset-bottom)] text-xs md:hidden"
      >
        {nav.map(({ label, icon: Icon, active }) => (
          <span
            key={label}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 ${
              active ? 'border-t-[3px] border-accent font-semibold' : 'text-text-muted'
            }`}
          >
            <Icon size={20} aria-hidden /> {label}
          </span>
        ))}
      </nav>

      <PurchaseSheet row={cycle.selected} onClose={() => cycle.select(null)} />
    </div>
  );
}
