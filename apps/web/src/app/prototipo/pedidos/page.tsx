'use client';

import { type FulfillmentStatus, money } from '@ordely/domain';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { EmptyState, PageHeader } from '@/components/page-header';
import { Input } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { FinancialIndicator, FulfillmentIndicator } from '@/components/ui/status-indicator';
import { formatDate, formatMoney, normalizeForSearch } from '@/lib/format';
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

export default function OrdersPrototypePage() {
  const { state } = usePrototype();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const needle = normalizeForSearch(query);
  const searched = state.orders
    .map((order) => orderView(state, order))
    .filter((view) =>
      normalizeForSearch(`${view.customerName} #${view.order.number}`).includes(needle),
    );
  const visible = searched.filter(filters[filter].match);

  return (
    <>
      <PageHeader title="Pedidos" />
      <div className="mb-3 flex flex-col gap-3 md:flex-row-reverse md:items-center md:justify-between">
        <label className="relative flex items-center md:w-72">
          <Search size={16} aria-hidden className="absolute left-3 text-text-faint" />
          <Input
            aria-label="Buscar cliente ou número"
            placeholder="Cliente ou número"
            className="pl-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <FilterTabs
          label="Filtrar pedidos"
          value={filter}
          onChange={setFilter}
          options={filterKeys.map((key) => ({
            value: key,
            label: filters[key].label,
            count: searched.filter(filters[key].match).length,
          }))}
        />
      </div>

      {visible.length === 0 ? <EmptyState>Nenhum pedido com esses filtros.</EmptyState> : null}

      <ul className="-mx-4 divide-y divide-border bg-surface md:hidden">
        {visible.map((view) => (
          <li key={view.order.id}>
            <Link href={`/prototipo/pedidos/${view.order.id}`} className="block px-4 py-2.5">
              <span className="flex justify-between gap-3 text-[16px]">
                <span className="truncate">{view.customerName}</span>
                <span className="shrink-0">{brl(view.totalMinor)}</span>
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-3 text-xs text-text-muted">
                <span className="flex items-center gap-2">
                  <span className="font-mono">#{view.order.number}</span>
                  <FulfillmentIndicator status={view.fulfillment} />
                </span>
                <span className="shrink-0">
                  {view.balanceMinor > 0n ? `falta ${brl(view.balanceMinor)}` : 'pago'}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {visible.length > 0 ? (
        <div className="hidden overflow-clip rounded-md border border-border bg-surface md:block">
          <table className="w-full border-collapse text-[13px]">
            <thead className="text-xs text-text-muted">
              <tr className="*:border-b *:border-border *:px-3 *:py-2 *:font-medium">
                <th className="w-20 text-left">Nº</th>
                <th className="text-left">Cliente</th>
                <th className="text-left">Confirmado</th>
                <th className="text-left">Atendimento</th>
                <th className="text-left">Pagamento</th>
                <th className="text-right">Total</th>
                <th className="text-right">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((view) => (
                <tr
                  key={view.order.id}
                  onClick={() => router.push(`/prototipo/pedidos/${view.order.id}`)}
                  className="h-10 cursor-pointer border-b border-border *:px-3 last:border-0 hover:bg-surface-subtle"
                >
                  <td className="font-mono">
                    <Link href={`/prototipo/pedidos/${view.order.id}`}>#{view.order.number}</Link>
                  </td>
                  <td>{view.customerName}</td>
                  <td className="text-text-muted">
                    {formatDate(view.order.confirmedAt, PROTOTYPE_NOW)}
                  </td>
                  <td>
                    <FulfillmentIndicator status={view.fulfillment} />
                  </td>
                  <td>
                    <FinancialIndicator status={view.financial} />
                  </td>
                  <td className="text-right">{brl(view.totalMinor)}</td>
                  <td className="text-right font-medium">
                    {view.balanceMinor > 0n ? (
                      brl(view.balanceMinor)
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
