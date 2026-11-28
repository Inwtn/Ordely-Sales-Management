'use client';

import type { ProposalDto } from '@ordely/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { ListSkeleton } from '@/components/ui/record-list';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { QueryState } from '@/features/settings/section';
import { formatShortDate } from '@/lib/format';
import { PROPOSAL_KEY, purchasingApi } from './api';
import { OrderPicker, toggled } from './order-picker';
import { useRefreshPurchasing } from './refresh';

const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

export function NewCycleScreen() {
  const proposal = useQuery({
    queryKey: PROPOSAL_KEY,
    queryFn: purchasingApi.proposal,
    staleTime: 0,
  });
  if (proposal.data) return <NewCycleForm proposal={proposal.data} />;
  return proposal.error ? (
    <QueryState error={proposal.error} onRetry={() => proposal.refetch()} />
  ) : (
    <ListSkeleton />
  );
}

function NewCycleForm({ proposal }: { proposal: ProposalDto }) {
  const router = useRouter();
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const [name, setName] = useState(
    () => `Compra de ${formatShortDate(new Date(`${today()}T12:00:00Z`))}`,
  );
  const [date, setDate] = useState(today);
  const [skippedOrders, setSkippedOrders] = useState<Set<string>>(new Set());
  const [skippedProducts, setSkippedProducts] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<string>();

  const chosen = proposal.orders.filter((order) => !skippedOrders.has(order.orderId));
  const products = new Map<string, { name: string; units: number }>();
  for (const item of chosen.flatMap((order) => order.items)) {
    const current = products.get(item.productId);
    products.set(item.productId, {
      name: item.productName,
      units: (current?.units ?? 0) + item.pending,
    });
  }
  const units = [...products]
    .filter(([id]) => !skippedProducts.has(id))
    .reduce((sum, [, product]) => sum + product.units, 0);

  const create = useMutation({
    mutationFn: () =>
      purchasingApi.createCycle({
        name,
        startsOn: date,
        excludeOrderIds: [...skippedOrders],
        excludeProductIds: [...skippedProducts],
      }),
    onSuccess: async (cycle) => {
      await refresh();
      notify('Lista criada.');
      router.replace(`/compras/${cycle.id}`);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = !name.trim() ? 'Dê um nome à lista.' : !date ? 'Informe a data.' : undefined;
    setProblem(found);
    if (!found) create.mutate();
  }

  return (
    <form noValidate className="mx-auto max-w-[640px]" onSubmit={submit}>
      <Summary title="Nova lista de compras" figure={units} caption="unidades a comprar" />
      <div className="mb-4 grid grid-cols-[1fr_150px] gap-2">
        <Field label="Nome da lista">
          <Input maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Data">
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
      </div>

      {proposal.orders.length === 0 ? (
        <p className="mb-4 text-text-muted">
          Nenhum pedido esperando compra fora de outra lista. Dá para criar a lista vazia e
          registrar compras nela.
        </p>
      ) : (
        <>
          <section aria-label="Pedidos" className="mb-4">
            <h2 className="mb-1 text-xs font-bold text-text-muted">Pedidos que entram</h2>
            <OrderPicker
              orders={proposal.orders}
              excluded={skippedOrders}
              onToggle={(id) => setSkippedOrders((current) => toggled(current, id))}
            />
          </section>
          <details className="mb-4 border-y border-border">
            <summary className="flex min-h-11 cursor-pointer items-center text-accent-text">
              Tirar produtos ({products.size - skippedProducts.size} na lista)
            </summary>
            <ul className="pb-2">
              {[...products].map(([id, product]) => (
                <li key={id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--accent-text)]"
                      checked={!skippedProducts.has(id)}
                      onChange={() => setSkippedProducts((current) => toggled(current, id))}
                    />
                    <span className="min-w-0 flex-1 truncate">{product.name}</span>
                    <span className="font-mono text-xs text-text-muted">{product.units} un.</span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}

      <FormError message={problem ?? create.error?.message} />
      <div className="mt-2 flex gap-2">
        <Button onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={create.isPending}>
          {create.isPending ? 'Criando…' : 'Criar lista'}
        </Button>
      </div>
    </form>
  );
}
