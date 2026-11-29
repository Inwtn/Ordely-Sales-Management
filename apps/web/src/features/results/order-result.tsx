'use client';

import type { OrderDto } from '@ordely/contracts';
import { useQuery } from '@tanstack/react-query';
import { Panel } from '@/components/page-header';
import { Disclosure } from '@/components/ui/disclosure';
import { amountIn } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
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
  const profit = useSession().can('profit.read');
  if (result.data && !result.data.applies) return null;

  const show = ({ minor, kind }: Figure) =>
    minor === null ? 'custo incompleto' : `${kind === 'estimado' ? '≈ ' : ''}${amount(minor)}`;

  return (
    <Panel title="Resultado">
      {result.data ? (
        <>
          <dl className="space-y-1 text-[13px]">
            <Row
              label={`Custo ${costFigure(result.data).kind}`}
              value={show(costFigure(result.data))}
            />
            <Row label="Despesas rateadas" value={amount(result.data.expensesMinor)} />
            {profit ? (
              <Row
                label={`Lucro ${profitFigure(result.data).kind}`}
                value={show(profitFigure(result.data))}
                strong
              />
            ) : null}
          </dl>
          {costFigure(result.data).minor === null ? (
            <p className="mt-1 text-xs text-text-muted">
              Falta o custo estimado de algum produto, ou a taxa da moeda dele.
            </p>
          ) : null}
          <Disclosure title="Custo por item">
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
          </Disclosure>
        </>
      ) : (
        <QueryState error={result.error} onRetry={() => result.refetch()} />
      )}
    </Panel>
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
