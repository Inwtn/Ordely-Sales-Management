'use client';

import { money } from '@ordely/domain';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { EmptyState, Summary } from '@/components/page-header';
import { Tile } from '@/components/ui/tile';
import { formatMoney, formatShortDate } from '@/lib/format';
import { OrderTile } from '@/prototype/order-tile';
import { PROTOTYPE_NOW } from '@/prototype/seed';
import { type OrderView, dashboard } from '@/prototype/selectors';
import { usePrototype } from '@/prototype/store-provider';

const brl = (minor: bigint) => formatMoney(money(minor, 'BRL'));
const VISIBLE = 4;

export default function DashboardPrototypePage() {
  const { state } = usePrototype();
  const data = dashboard(state, PROTOTYPE_NOW);

  const groups: { title: string; views: OrderView[]; detail: (view: OrderView) => string }[] = [
    {
      title: 'Previsão vencida',
      views: data.overdue,
      detail: (view) =>
        `previsto para ${formatShortDate(new Date(`${view.order.expectedDate}T12:00:00Z`))}`,
    },
    {
      title: 'Prontos para entrega',
      views: data.ready,
      detail: (view) => `${view.items.length} ${view.items.length === 1 ? 'produto' : 'produtos'}`,
    },
    {
      title: 'Entregues e não pagos',
      views: data.deliveredOwing,
      detail: (view) => `falta ${brl(view.balanceMinor)}`,
    },
  ];
  const attention =
    groups.reduce((total, group) => total + group.views.length, 0) + data.unavailable.length;

  return (
    <>
      <Summary
        title="Painel"
        aside="Novembro"
        figure={attention}
        caption="itens precisam de você"
        stats={[
          { label: 'Vendas no mês', value: brl(data.salesMinor) },
          { label: 'Recebido', value: brl(data.receivedMinor) },
          { label: 'A receber', value: brl(data.receivableMinor) },
        ]}
      />

      {attention === 0 ? <EmptyState>Nada pendente por enquanto.</EmptyState> : null}

      <div className="grid gap-x-4 lg:grid-cols-2">
        {groups
          .filter((group) => group.views.length > 0)
          .map((group) => (
            <Group key={group.title} title={group.title} count={group.views.length}>
              {group.views.slice(0, VISIBLE).map((view) => (
                <Row
                  key={view.order.id}
                  href={`/prototipo/pedidos/${view.order.id}`}
                  tile={<OrderTile view={view} />}
                  title={view.customerName}
                  detail={`#${view.order.number} · ${group.detail(view)}`}
                />
              ))}
            </Group>
          ))}
        {data.unavailable.length > 0 ? (
          <Group title="Produtos indisponíveis" count={data.unavailable.length}>
            {data.unavailable.map((row) => (
              <Row
                key={row.product.id}
                href="/prototipo/compras?filtro=unavailable"
                tile={<Tile state="unavailable" count={row.missing} label="Indisponível" />}
                title={row.product.name}
                detail={`${row.missing} un. esperadas`}
              />
            ))}
          </Group>
        ) : null}
      </div>

      <dl className="mt-2 flex flex-wrap gap-x-10 gap-y-3 border-t border-border pt-4">
        <Indicator label="Pedidos aguardando compra" value={String(data.awaitingPurchase)} />
        <Indicator label="Lucro realizado nos entregues" value={brl(data.realizedProfitMinor)} />
      </dl>
    </>
  );
}

function Group({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-3 min-w-0">
      <h2 className="flex items-center justify-between py-1.5 text-xs font-bold text-text-muted md:px-1">
        {title}
        <span className="font-mono font-normal">{count}</span>
      </h2>
      <ul className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
        {children}
      </ul>
    </section>
  );
}

function Row({
  href,
  tile,
  title,
  detail,
}: {
  href: string;
  tile: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-surface-subtle md:px-3"
      >
        {tile}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold md:text-[13px]">{title}</span>
          <span className="block truncate text-xs text-text-muted">{detail}</span>
        </span>
        <ChevronRight size={16} aria-hidden className="shrink-0 text-text-muted" />
      </Link>
    </li>
  );
}

function Indicator({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="font-mono text-[18px] tracking-tight">{value}</dd>
    </div>
  );
}
