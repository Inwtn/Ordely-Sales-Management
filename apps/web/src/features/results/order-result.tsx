'use client';

import type { OrderDto } from '@ordely/contracts';
import { useQuery } from '@tanstack/react-query';
import { amountIn } from '@/features/orders/labels';
import { QueryState } from '@/features/settings/section';
import { orderResultKey, resultsApi } from './api';
import { type Figure, bestFigure, costFigure, profitFigure } from './profit';

/** Quanto o pedido custou e rende, dizendo se é estimado ou realizado. */
export function OrderResultSection({ order }: { order: OrderDto }) {
  const result = useQuery({
    queryKey: orderResultKey(order.id, order.version),
    queryFn: () => resultsApi.order(order.id),
  });
  const amount = amountIn(order.currency);
  if (result.data && !result.data.applies) return null;

  const show = ({ minor, kind }: Figure) =>
    minor === null ? 'custo incompleto' : `${kind === 'estimado' ? '≈ ' : ''}${amount(minor)}`;

  return (
    <section aria-label="Resultado" className="mt-3 min-w-0">
      <h2 className="py-1.5 text-xs font-bold text-text-muted md:px-1">Resultado</h2>
      <div className="-mx-4 border-y border-border bg-surface px-4 py-2 md:mx-0 md:rounded-md md:border md:px-3">
        {result.data ? (
          <>
            <dl className="space-y-1 text-[13px]">
              <Row
                label={`Custo ${costFigure(result.data).kind}`}
                value={show(costFigure(result.data))}
              />
              <Row label="Despesas rateadas" value={amount(result.data.expensesMinor)} />
              <Row
                label={`Lucro ${profitFigure(result.data).kind}`}
                value={show(profitFigure(result.data))}
                strong
              />
            </dl>
            {costFigure(result.data).minor === null ? (
              <p className="mt-1 text-xs text-text-muted">
                Falta o custo estimado de algum produto, ou a taxa da moeda dele.
              </p>
            ) : null}
            <details className="mt-1">
              <summary className="flex min-h-11 cursor-pointer items-center text-[13px] text-accent-text md:min-h-8">
                Custo por item
              </summary>
              <dl className="space-y-1 pb-1 text-[13px]">
                {result.data.items.map((item) => {
                  const figure = bestFigure(item.realizedCostMinor, item.estimatedCostMinor);
                  return (
                    <Row
                      key={item.itemId}
                      label={`${item.productName} (${figure.kind})`}
                      value={show(figure)}
                    />
                  );
                })}
              </dl>
            </details>
          </>
        ) : (
          <QueryState error={result.error} onRetry={() => result.refetch()} />
        )}
      </div>
    </section>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className={strong ? 'font-semibold' : 'text-text-muted'}>{label}</dt>
      <dd className={`shrink-0 font-mono text-xs ${strong ? 'font-semibold' : ''}`}>{value}</dd>
    </div>
  );
}
