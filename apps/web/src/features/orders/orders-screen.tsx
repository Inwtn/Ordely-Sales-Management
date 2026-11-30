'use client';

import type { OrderFilter, OrderSummaryDto } from '@ordely/contracts';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EmptyState, PageHeader } from '@/components/page-header';
import { Button, buttonClass } from '@/components/ui/button';
import { Figures } from '@/components/ui/figures';
import { SearchField } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { Pagination, pageRange, usePage } from '@/components/ui/pagination';
import { ListSkeleton, RecordList } from '@/components/ui/record-list';
import { FinancialIndicator, FulfillmentIndicator } from '@/components/ui/status-indicator';
import { customersApi } from '@/features/customers/api';
import { useFilters, useSearchShortcut } from '@/features/list/use-filters';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { formatDate } from '@/lib/format';
import { messages } from '@/messages/pt-BR';
import { ordersApi } from './api';
import { amountIn, balanceOf } from './labels';

/** Valor no endereço e rótulo de cada filtro rápido. */
const FILTERS: [OrderFilter, string, string][] = [
  ['all', '', 'Todos'],
  ['awaiting', 'aguardando', 'Aguardando compra'],
  ['ready', 'prontos', 'Prontos'],
  ['with_balance', 'saldo', 'Com saldo'],
  ['draft', 'rascunhos', 'Rascunhos'],
  ['cancelled', 'cancelados', 'Cancelados'],
];

const ORDERS_PAGE = 30;

export function OrdersScreen() {
  const router = useRouter();
  const { organization, can } = useSession();
  const selling = can('sales.write');
  const amount = amountIn(organization.baseCurrency);
  const { params, set, search, setSearch, term } = useFilters();
  const searchRef = useSearchShortcut();
  const filter = FILTERS.find(([, slug]) => slug === (params.get('filtro') ?? ''))?.[0] ?? 'all';
  const customerId = params.get('cliente') ?? undefined;

  const overview = useQuery({
    queryKey: ['orders', 'overview', customerId ?? ''],
    queryFn: () => ordersApi.overview(customerId),
  });
  const customer = useQuery({
    queryKey: ['customers', 'one', customerId],
    queryFn: () => customersApi.get(customerId!),
    enabled: Boolean(customerId),
  });
  const list = useInfiniteQuery({
    queryKey: ['orders', 'list', filter, term, customerId ?? ''],
    queryFn: ({ pageParam }) =>
      ordersApi.list({
        filter,
        search: term,
        ...(customerId ? { customerId } : {}),
        ...(pageParam ? { cursor: pageParam } : {}),
        limit: ORDERS_PAGE,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });
  // O servidor pagina por cursor: as páginas já lidas ficam guardadas para voltar.
  const [wanted, setPage] = usePage(`${filter}|${term}|${customerId ?? ''}`);
  const loaded = list.data?.pages.length ?? 1;
  const page = Math.min(wanted, loaded);
  const orders = list.data?.pages[page - 1]?.items;

  async function turn(next: number) {
    if (next > loaded) await list.fetchNextPage();
    setPage(next);
    window.scrollTo({ top: 0 });
  }

  const balance = (order: OrderSummaryDto) =>
    balanceOf(order) > 0n ? amount(balanceOf(order)) : '';
  const counts = overview.data?.counts;
  const filtered = Boolean(term || customerId || filter !== 'all');
  // As contagens não consideram a busca: com ela, não se sabe o total.
  const total = term ? undefined : counts?.[filter];

  return (
    <>
      <PageHeader
        title={messages.nav.orders}
        // No celular, o botão "+" da barra inferior já faz isso.
        actions={
          selling ? (
            <Link href="/pedidos/novo" className={buttonClass('primary', 'md', 'max-md:hidden')}>
              <Plus size={16} aria-hidden /> {messages.nav.newOrder}
            </Link>
          ) : null
        }
      />
      <Figures
        figures={[
          // Os totais do negócio são do financeiro; o saldo de um cliente filtrado, de todos.
          ...(can('finance.read') || customerId
            ? [
                {
                  label: 'A receber',
                  value: overview.data?.receivableMinor
                    ? amount(overview.data.receivableMinor)
                    : '–',
                  strong: true,
                },
                {
                  label: 'Vendido',
                  value: overview.data?.purchasedMinor ? amount(overview.data.purchasedMinor) : '–',
                },
              ]
            : []),
          { label: 'Aguardando compra', value: counts?.awaiting ?? '–' },
          { label: 'Prontos', value: counts?.ready ?? '–' },
        ]}
      />
      <div className="mb-3 flex flex-col gap-2">
        <SearchField
          ref={searchRef}
          label="Buscar por cliente ou número"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <FilterTabs
          label="Filtro"
          value={filter}
          onChange={(value) => set('filtro', FILTERS.find(([name]) => name === value)![1])}
          options={FILTERS.map(([value, , label]) => ({
            value,
            label,
            count: counts?.[value] ?? 0,
          }))}
        />
        {customerId ? (
          <Button className="self-start" onClick={() => set('cliente', '')}>
            Cliente: {customer.data?.name ?? '…'} <X size={14} aria-label="remover filtro" />
          </Button>
        ) : null}
      </div>

      {!orders ? (
        list.error ? (
          <QueryState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <ListSkeleton />
        )
      ) : orders.length === 0 ? (
        <EmptyState>
          {filtered ? (
            <>
              <p>Nenhum pedido com esses filtros.</p>
              <Button
                className="mt-3"
                onClick={() => {
                  setSearch('');
                  router.replace('/pedidos', { scroll: false });
                }}
              >
                Limpar filtros
              </Button>
            </>
          ) : (
            <>
              <p>{messages.empty.orders}</p>
              {selling ? (
                <Link href="/pedidos/novo" className={buttonClass('primary', 'md', 'mt-4')}>
                  Registrar o primeiro pedido
                </Link>
              ) : null}
            </>
          )}
        </EmptyState>
      ) : (
        <>
          <RecordList
            label={messages.nav.orders}
            rows={orders}
            onOpen={(order) => router.push(`/pedidos/${order.id}`)}
            columns={[
              { header: 'Cliente', cell: (order) => order.customer.name },
              {
                header: 'Pedido',
                cell: (order) => (
                  <span className="font-mono">
                    #{order.number} · {formatDate(new Date(order.createdAt), new Date())}
                  </span>
                ),
              },
              {
                header: 'Situação',
                cell: (order) => <FulfillmentIndicator status={order.fulfillmentStatus} />,
              },
              {
                header: 'Pagamento',
                cell: (order) => <FinancialIndicator status={order.financialStatus} />,
              },
              { header: 'Total', cell: (order) => amount(order.totalMinor), numeric: true },
              { header: 'Saldo', cell: balance, numeric: true },
            ]}
            summary={(order) => ({
              title: order.customer.name,
              value: amount(order.totalMinor),
              meta: (
                <span className="flex items-center gap-2">
                  <span className="font-mono">#{order.number}</span>
                  <FulfillmentIndicator status={order.fulfillmentStatus} />
                  {balance(order) ? <span className="truncate">deve {balance(order)}</span> : null}
                </span>
              ),
            })}
          />
          <Pagination
            label="pedidos"
            range={pageRange(page, ORDERS_PAGE, orders.length, total)}
            total={total}
            hasNext={page < loaded || Boolean(list.hasNextPage)}
            busy={list.isFetchingNextPage}
            onChange={turn}
          />
        </>
      )}
    </>
  );
}
