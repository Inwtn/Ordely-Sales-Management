'use client';

import { type Money, convert, money, parseExchangeRate, sum } from '@ordely/domain';
import { useState } from 'react';
import { normalizeForSearch } from '@/lib/format';
import { type Filter, filters } from '../purchase-list';
import { BASE_CURRENCY, type PurchaseRow, SUGGESTED_USD_RATE, purchaseRows } from '../selectors';
import { usePrototype } from '../store-provider';

/** Estimativa só do que ainda falta comprar. */
export function missingEstimate(row: PurchaseRow): Money | null {
  const cost = row.product.estimatedCostUsdMinor;
  if (cost === null) return null;
  return convert(
    money(cost * BigInt(row.missing), 'USD'),
    BASE_CURRENCY,
    parseExchangeRate(SUGGESTED_USD_RATE),
  );
}

export function waitingCustomers(row: PurchaseRow): { name: string; units: number }[] {
  return row.linked
    .filter((link) => link.quantity > link.allocated)
    .map((link) => ({
      name: link.customerName.split(' ')[0] ?? link.customerName,
      units: link.quantity - link.allocated,
    }));
}

export function useCycle() {
  const { state } = usePrototype();
  const [filter, setFilter] = useState<Filter>('missing');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rows = purchaseRows(state);
  const needle = normalizeForSearch(query);
  const searched = rows.filter((row) =>
    normalizeForSearch(
      [row.product.name, row.product.sku, ...row.linked.map((l) => l.customerName)].join(' '),
    ).includes(needle),
  );
  const visible = searched.filter(filters[filter].match);
  const groups = [...new Set(visible.map((row) => row.product.category))].map((category) => ({
    category,
    rows: visible.filter((row) => row.product.category === category),
  }));
  const pending = rows.filter(filters.missing.match);

  const total = (values: (Money | null)[]) =>
    sum(
      values.filter((value): value is Money => value !== null),
      BASE_CURRENCY,
    );

  return {
    name: state.cycleName,
    rows,
    groups,
    visibleCount: visible.length,
    filter,
    setFilter,
    query,
    setQuery,
    count: (key: Filter) => searched.filter(filters[key].match).length,
    selected: rows.find((row) => row.product.id === selectedId) ?? null,
    select: setSelectedId,
    stats: {
      products: rows.length,
      bought: rows.filter((row) => row.state === 'bought').length,
      partial: rows.filter((row) => row.state === 'partially_bought').length,
      unavailable: rows.filter((row) => row.state === 'unavailable').length,
      pendingProducts: pending.length,
      missingUnits: pending.reduce((units, row) => units + row.missing, 0),
      waiting: new Set(pending.flatMap((row) => waitingCustomers(row).map((c) => c.name))).size,
      estimated: total(rows.map((row) => row.estimated)),
      spent: total(rows.map((row) => row.spent)),
      remaining: total(pending.map(missingEstimate)),
      withoutEstimate: pending.filter((row) => !row.estimated).length,
    },
  };
}

export type Cycle = ReturnType<typeof useCycle>;
