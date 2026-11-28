'use client';

import type { LeftoverDto, LeftoverListDto } from '@ordely/contracts';
import type { CurrencyCode } from '@ordely/domain';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { EmptyState, Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { ListSkeleton } from '@/components/ui/record-list';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { amountIn, asCurrency } from '@/features/orders/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { formatDate } from '@/lib/format';
import { LEFTOVERS_KEY, purchasingApi } from './api';
import { ProductPurchaseSheet } from './purchase-sheet';
import { useRefreshPurchasing } from './refresh';

export function LeftoversScreen() {
  const { organization } = useSession();
  const leftovers = useQuery({ queryKey: LEFTOVERS_KEY, queryFn: purchasingApi.leftovers });
  if (leftovers.data) {
    return <Leftovers data={leftovers.data} base={asCurrency(organization.baseCurrency)} />;
  }
  return leftovers.error ? (
    <QueryState error={leftovers.error} onRetry={() => leftovers.refetch()} />
  ) : (
    <ListSkeleton />
  );
}

function Leftovers({ data, base }: { data: LeftoverListDto; base: CurrencyCode }) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const [buying, setBuying] = useState(false);
  const [losing, setLosing] = useState<LeftoverDto>();
  const total = data.items.reduce((sum, item) => sum + item.available, 0);

  const allocate = useMutation({
    mutationFn: purchasingApi.allocateLeftovers,
    onSuccess: async () => {
      await refresh();
      notify('Sobra alocada aos pedidos mais antigos.');
    },
    onError: (error) => notify(error.message),
  });
  const remove = useMutation({
    mutationFn: purchasingApi.removePurchase,
    onSuccess: async () => {
      await refresh();
      notify('Compra excluída.');
    },
    onError: (error) => notify(error.message),
  });

  return (
    <>
      <Summary
        title="Sobras"
        aside={
          <Link href="/compras" className="inline-flex h-7 items-center gap-1">
            <ArrowLeft size={14} aria-hidden /> Compras
          </Link>
        }
        figure={total}
        caption={total === 1 ? 'unidade sem dono' : 'unidades sem dono'}
      />
      <div className="mb-3 flex *:flex-1 md:justify-end md:*:flex-none">
        <Button variant="primary" onClick={() => setBuying(true)}>
          <Plus size={16} aria-hidden /> Compra avulsa
        </Button>
      </div>
      {data.items.length === 0 ? (
        <EmptyState>
          Compras a mais e pedidos cancelados deixam unidades aqui. O que você já tinha entra como
          compra avulsa.
        </EmptyState>
      ) : (
        <ul className="-mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
          {data.items.map((item) => (
            <li key={item.productId} aria-label={item.name} className="px-4 py-3 md:px-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block font-semibold">{item.name}</span>
                  <span className="text-xs text-text-muted">
                    <span className="font-mono">{item.sku}</span> · {item.available}{' '}
                    {item.available === 1 ? 'disponível' : 'disponíveis'}
                    {item.pending > 0 ? ` · pedidos esperam ${item.pending}` : ''}
                  </span>
                </span>
                <span className="flex gap-1">
                  {item.pending > 0 ? (
                    <Button
                      variant="primary"
                      disabled={allocate.isPending}
                      onClick={() => allocate.mutate(item.productId)}
                    >
                      Alocar
                    </Button>
                  ) : null}
                  <Button variant="ghost" onClick={() => setLosing(item)}>
                    Dar baixa
                  </Button>
                </span>
              </div>
              <ul className="mt-1 text-xs text-text-muted">
                {item.lines.map((line) => (
                  <li key={line.purchaseId} className="flex items-center justify-between gap-2">
                    <span>
                      {line.available} ×{' '}
                      {amountIn(line.unitCost.currency)(line.unitCost.amountMinor)} ·{' '}
                      {line.cycleName ?? 'compra avulsa'} ·{' '}
                      {formatDate(new Date(line.purchasedAt), new Date())}
                    </span>
                    {line.standalone ? (
                      <Button
                        variant="ghost"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (window.confirm('Excluir esta compra avulsa?')) {
                            remove.mutate(line.purchaseId);
                          }
                        }}
                      >
                        Excluir
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {buying ? (
        <ProductPurchaseSheet
          cycleId={null}
          base={base}
          rates={data.suggestedRates}
          onClose={() => setBuying(false)}
        />
      ) : null}
      {losing ? <WriteOff item={losing} onClose={() => setLosing(undefined)} /> : null}
    </>
  );
}

function WriteOff({ item, onClose }: { item: LeftoverDto; onClose: () => void }) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string>();
  const writeOff = useMutation({
    mutationFn: () => purchasingApi.writeOff(item.productId, { quantity, reason }),
    onSuccess: async () => {
      await refresh();
      notify('Baixa registrada.');
      onClose();
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = reason.trim() ? undefined : 'Diga o motivo da baixa.';
    setProblem(found);
    if (!found) writeOff.mutate();
  }
  return (
    <Sheet open title={`Dar baixa: ${item.name}`} onClose={onClose}>
      <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
        <p className="text-text-muted">Para unidades perdidas ou estragadas. Reduz a sobra.</p>
        <QuantityStepper
          label="Unidades perdidas"
          value={quantity}
          max={item.available}
          onChange={setQuantity}
        />
        <Field label="Motivo">
          <Input
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <FormError message={problem ?? writeOff.error?.message} />
        <Button type="submit" variant="destructive" disabled={writeOff.isPending}>
          Registrar baixa
        </Button>
      </form>
    </Sheet>
  );
}
