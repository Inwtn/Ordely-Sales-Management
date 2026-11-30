'use client';

import type { InsightsDto } from '@ordely/contracts';
import Link from 'next/link';
import { useState } from 'react';
import { monthName } from './months';

type View = 'products' | 'categories' | 'customers';

const VIEWS: Record<View, { tab: string; name: string; quantity: string; rest: string }> = {
  products: { tab: 'Produtos', name: 'Produto', quantity: 'Unid.', rest: 'Demais produtos' },
  categories: { tab: 'Categorias', name: 'Categoria', quantity: '', rest: 'Outras' },
  customers: { tab: 'Clientes', name: 'Cliente', quantity: 'Pedidos', rest: 'Demais clientes' },
};

interface Row {
  id: string;
  label: string;
  quantity?: number;
  salesMinor: string;
  href?: string;
}

function rowsOf(insights: InsightsDto, view: View): Row[] {
  if (view === 'categories') {
    return insights.categories.map((category) => ({
      id: `${category.others}-${category.name}`,
      label: category.others ? 'Outras' : (category.name ?? 'Sem categoria'),
      salesMinor: category.salesMinor,
    }));
  }
  const top: Row[] =
    view === 'products'
      ? insights.topProducts.map((product) => ({
          id: product.productId,
          label: product.name,
          quantity: product.units,
          salesMinor: product.salesMinor,
        }))
      : insights.topCustomers.map((customer) => ({
          id: customer.customerId,
          label: customer.name,
          quantity: customer.orders,
          salesMinor: customer.salesMinor,
          href: `/pedidos?cliente=${customer.customerId}`,
        }));
  const sales = BigInt(insights.trend.at(-1)!.salesMinor);
  const rest = top.reduce((left, row) => left - BigInt(row.salesMinor), sales);
  return rest > 0n
    ? [...top, { id: 'rest', label: VIEWS[view].rest, salesMinor: String(rest) }]
    : top;
}

/** O que vendeu no mês, por produto, categoria ou cliente, numa tabela só. */
export function Sold({
  insights,
  amount,
}: {
  insights: InsightsDto;
  amount: (minor: string) => string;
}) {
  const [view, setView] = useState<View>('products');
  const rows = rowsOf(insights, view);
  const total = Number(insights.trend.at(-1)!.salesMinor);
  const share = (minor: string) => (total === 0 ? 0 : (Number(minor) / total) * 100);
  const { name, quantity } = VIEWS[view];
  const title = `O que vendeu em ${monthName(insights.month)}`;

  return (
    <section aria-label="O que vendeu" className="min-w-0 border-t border-border-strong">
      {/* No celular, as abas descem para baixo do título. */}
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-3">
        <h2 className="pt-2 text-[15px] font-semibold sm:pt-0">{title}</h2>
        <div role="group" aria-label="Agrupar por" className="flex gap-4">
          {(Object.keys(VIEWS) as View[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={`h-11 border-b-2 text-[13px] md:h-9 ${
                view === value
                  ? 'border-accent font-semibold text-text'
                  : 'border-transparent text-text-muted hover:text-text'
              }`}
            >
              {VIEWS[value].tab}
            </button>
          ))}
        </div>
      </header>
      {rows.length === 0 ? (
        <p className="py-3 text-text-muted">Nada vendido neste mês.</p>
      ) : (
        <table className="w-full text-right">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-border text-xs text-text-muted">
              <th scope="col" className="py-2 text-left font-medium">
                {name}
              </th>
              <th scope="col" className="px-2 py-2 font-medium">
                {quantity}
              </th>
              <th scope="col" className="px-2 py-2 font-medium">
                Valor
              </th>
              <th scope="col" className="py-2 pl-2 font-medium">
                Parte
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.id} className="text-[13px]">
                <th scope="row" className="w-full max-w-0 truncate py-2.5 text-left font-medium">
                  {row.href ? (
                    <Link href={row.href} className="hover:text-accent-text">
                      {row.label}
                    </Link>
                  ) : (
                    row.label
                  )}
                </th>
                <td className="px-2 font-mono">{row.quantity}</td>
                <td className="whitespace-nowrap px-2 font-mono">{amount(row.salesMinor)}</td>
                <td className="whitespace-nowrap pl-2 font-mono">
                  <span
                    aria-hidden
                    className="mr-2 hidden h-1 rounded-r-sm align-middle sm:inline-block"
                    style={{
                      width: share(row.salesMinor) * 0.8,
                      background: 'var(--chart-sold)',
                    }}
                  />
                  {Math.round(share(row.salesMinor))}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
