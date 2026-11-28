'use client';

import { ClipboardList, Home, Plus, Search, ShoppingBasket, Users } from 'lucide-react';
import Link from 'next/link';
import { formatMoney } from '@/lib/format';
import { type Filter, filterKeys, filters } from '../purchase-list';
import { PurchaseSheet } from '../purchase-sheet';
import type { PurchaseRow } from '../selectors';
import { missingEstimate, useCycle, waitingCustomers } from './use-cycle';

const nav = [
  { label: 'Início', icon: Home },
  { label: 'Pedidos', icon: ClipboardList },
  { label: 'Compras', icon: ShoppingBasket, active: true },
  { label: 'Clientes', icon: Users },
];

function Mark() {
  return (
    <span className="flex items-center gap-2 text-[20px] font-extrabold tracking-tight">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
        <circle cx="13" cy="13" r="13" fill="var(--sun)" />
        <path d="M7 13.5l4.2 4.2L19.5 9" fill="none" stroke="#1e1a12" strokeWidth="3.2" />
      </svg>
      ordely
    </span>
  );
}

function ProductTicket({ row, onBuy }: { row: PurchaseRow; onBuy: () => void }) {
  const waiting = waitingCustomers(row);
  const unavailable = row.state === 'unavailable';
  const done = row.missing === 0;
  const estimate = missingEstimate(row);
  const stamp = unavailable
    ? 'bg-danger text-on-accent'
    : done
      ? 'bg-accent text-on-accent'
      : 'bg-[var(--sun)] text-[#1e1a12]';

  return (
    <li className="flex flex-col rounded-lg border border-border bg-surface">
      <div className="flex gap-3 p-3">
        <div
          className={`flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center rounded-md ${stamp}`}
        >
          <span className="text-[36px] font-extrabold leading-9">
            {done ? row.bought : row.missing}
          </span>
          <span className="text-[11px] font-semibold">
            {unavailable ? 'em falta' : done ? 'comprado' : `de ${row.needed}`}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[17px] font-bold leading-[21px]">{row.product.name}</h3>
          <p className="mt-1 text-[13px] text-text-muted">
            {done
              ? `Gasto ${formatMoney(row.spent)}`
              : estimate
                ? `Cerca de ${formatMoney(estimate)}`
                : 'Sem estimativa de preço'}
          </p>
        </div>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 border-t border-dashed border-border-strong px-3 py-2.5">
        <ul aria-label="Esperando" className="flex min-w-0 flex-wrap gap-1.5">
          {waiting.map((customer, index) => (
            <li
              key={`${customer.name}-${index}`}
              className="flex h-7 items-center gap-1.5 rounded-sm bg-surface-subtle pl-2 pr-1 text-[13px]"
            >
              {customer.name}
              <span className="flex h-5 min-w-5 items-center justify-center rounded-sm bg-surface px-1 font-bold">
                {customer.units}
              </span>
            </li>
          ))}
          {waiting.length === 0 ? (
            <li className="flex h-7 items-center text-[13px] text-text-muted">Ninguém esperando</li>
          ) : null}
        </ul>
        <button
          type="button"
          onClick={onBuy}
          className={`h-11 shrink-0 rounded-md px-4 text-[15px] font-bold md:h-9 md:text-[14px] ${
            done || unavailable
              ? 'border-2 border-border-strong text-text-muted'
              : 'bg-accent text-on-accent hover:bg-accent-hover'
          }`}
        >
          {done ? 'Ajustar' : unavailable ? 'Rever' : 'Comprei'}
        </button>
      </div>
    </li>
  );
}

export function Balcao() {
  const cycle = useCycle();
  const { stats } = cycle;
  const progress = Math.round((stats.bought / Math.max(1, stats.products)) * 100);

  return (
    <div className="pb-24 md:pb-10">
      <div className="bg-accent text-on-accent">
        <div className="mx-auto max-w-[1180px] px-4">
          <div className="flex h-14 items-center justify-between gap-4">
            <Mark />
            <ul className="hidden gap-1 md:flex">
              {nav.map(({ label, active }) => (
                <li
                  key={label}
                  className={`rounded-md px-3 py-1.5 text-[15px] ${
                    active ? 'bg-on-accent font-bold text-accent' : 'text-on-accent/80'
                  }`}
                >
                  {label}
                </li>
              ))}
            </ul>
            <Link
              href="/prototipo/pedidos/novo"
              className="hidden h-10 items-center gap-2 rounded-md bg-[var(--sun)] px-4 font-bold text-[#1e1a12] md:flex"
            >
              <Plus size={18} aria-hidden /> Novo pedido
            </Link>
            <span className="text-[13px] text-on-accent/80 md:hidden">{cycle.name}</span>
          </div>

          <header className="flex flex-col gap-4 pb-5 pt-2 md:flex-row md:items-end md:justify-between md:pb-8 md:pt-6">
            <div>
              <p className="hidden text-[15px] text-on-accent/80 md:block">{cycle.name}</p>
              <h1 className="text-[40px] font-extrabold leading-[42px] tracking-tight md:text-[64px] md:leading-[64px]">
                Faltam <span className="text-[var(--sun)]">{stats.missingUnits}</span> unidades
              </h1>
              <p className="mt-2 text-[15px] text-on-accent/85">
                {stats.pendingProducts} produtos para {stats.waiting} clientes
              </p>
            </div>
            <div className="md:w-[380px]">
              <div className="mb-2 flex items-baseline justify-between text-[13px]">
                <span>
                  {stats.bought} de {stats.products} produtos comprados
                </span>
                <span className="font-bold">{progress}%</span>
              </div>
              <div aria-hidden className="h-3 overflow-clip rounded-sm bg-black/30">
                <div className="h-full bg-[var(--sun)]" style={{ width: `${progress}%` }} />
              </div>
              <dl className="mt-3 flex justify-between gap-4">
                <div>
                  <dt className="text-xs text-on-accent/75">Já gastou</dt>
                  <dd className="text-[22px] font-bold">{formatMoney(stats.spent)}</dd>
                </div>
                <div className="text-right">
                  <dt className="text-xs text-on-accent/75">Ainda precisa de cerca de</dt>
                  <dd className="text-[22px] font-bold">{formatMoney(stats.remaining)}</dd>
                </div>
              </dl>
            </div>
          </header>
        </div>
      </div>

      <div className="sticky top-0 z-10 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <label className="relative flex items-center md:order-2 md:w-80">
            <Search size={18} aria-hidden className="absolute left-3 text-text-muted" />
            <input
              aria-label="Buscar produto ou cliente"
              placeholder="Buscar produto ou cliente"
              value={cycle.query}
              onChange={(event) => cycle.setQuery(event.target.value)}
              className="h-11 w-full rounded-md border-2 border-border bg-surface pl-10 pr-3 text-[16px] md:h-10 md:text-[14px]"
            />
          </label>
          <div role="group" aria-label="Filtros" className="flex gap-2 overflow-x-auto">
            {filterKeys.map((key: Filter) => (
              <button
                key={key}
                type="button"
                aria-pressed={cycle.filter === key}
                onClick={() => cycle.setFilter(key)}
                className={`h-10 shrink-0 rounded-md px-3.5 text-[14px] font-semibold ${
                  cycle.filter === key
                    ? 'bg-text text-bg'
                    : 'border-2 border-border bg-surface text-text-muted'
                }`}
              >
                {filters[key].label} <span className="ml-1 font-extrabold">{cycle.count(key)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1180px] px-4">
        {cycle.groups.map((group) => (
          <section key={group.category}>
            <h2 className="mb-3 mt-6 text-[22px] font-extrabold tracking-tight">
              {group.category}
            </h2>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {group.rows.map((row) => (
                <ProductTicket
                  key={row.product.id}
                  row={row}
                  onBuy={() => cycle.select(row.product.id)}
                />
              ))}
            </ul>
          </section>
        ))}
        {cycle.visibleCount === 0 ? (
          <p className="py-12 text-center text-text-muted">Nenhum produto com esses filtros.</p>
        ) : null}
      </div>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 items-center border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] text-xs md:hidden"
      >
        {nav.map(({ label, icon: Icon, active }, index) => (
          <span
            key={label}
            style={{ gridColumn: index < 2 ? index + 1 : index + 2, gridRow: 1 }}
            className={`flex h-16 flex-col items-center justify-center gap-1 ${
              active ? 'font-bold text-accent' : 'text-text-muted'
            }`}
          >
            <Icon size={22} aria-hidden /> {label}
          </span>
        ))}
        <Link
          href="/prototipo/pedidos/novo"
          aria-label="Novo pedido"
          style={{ gridColumn: 3, gridRow: 1 }}
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--sun)] text-[#1e1a12]"
        >
          <Plus size={26} aria-hidden />
        </Link>
      </nav>

      <PurchaseSheet row={cycle.selected} onClose={() => cycle.select(null)} />
    </div>
  );
}
