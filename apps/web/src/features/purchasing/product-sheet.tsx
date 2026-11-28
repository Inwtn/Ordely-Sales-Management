'use client';

import type { CycleDto, CycleRowDto, DemandDto, PurchaseDto } from '@ordely/contracts';
import { type CurrencyCode, SUPPORTED_CURRENCIES, isCurrencyCode } from '@ordely/domain';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { amountIn } from '@/features/orders/labels';
import { formatDate } from '@/lib/format';
import { purchasingApi } from './api';
import { previewPurchase } from './list-logic';
import { PurchaseFields, purchaseInput, usePurchaseValues } from './purchase-fields';
import { useRefreshPurchasing } from './refresh';

const asCurrency = (code: string | undefined, fallback: CurrencyCode): CurrencyCode =>
  code && isCurrencyCode(code) ? code : fallback;

const heading = 'mb-1 mt-5 text-xs font-bold text-text-muted';

/** O produto na lista: registrar compra primeiro; depois quem espera, compras e opções. */
export function ProductSheet({
  cycle,
  row,
  base,
  onClose,
}: {
  cycle: CycleDto;
  row: CycleRowDto;
  base: CurrencyCode;
  onClose: () => void;
}) {
  const open = cycle.status === 'open';
  const [editing, setEditing] = useState<PurchaseDto | null>(null);

  return (
    <Sheet open title={row.name} onClose={onClose}>
      <p className="text-text-muted">
        <span className="font-mono">{row.sku}</span> · faltam {row.missing} de {row.needed}
        {row.unavailable ? ' · indisponível' : ''}
      </p>
      {open ? (
        editing ? (
          <EditPurchase
            key={editing.id}
            purchase={editing}
            base={base}
            rates={cycle.suggestedRates}
            onDone={() => setEditing(null)}
          />
        ) : (
          <NewPurchase
            // O formulário recomeça quando a lista muda.
            key={`${row.missing}-${row.purchases.length}`}
            cycle={cycle}
            row={row}
            base={base}
            onClose={onClose}
          />
        )
      ) : null}
      <Demands row={row} editable={open} />
      {row.purchases.length > 0 ? (
        <Purchases row={row} base={base} editable={open} onEdit={setEditing} />
      ) : null}
      {open ? <Options key={row.productId} cycle={cycle} row={row} base={base} /> : null}
    </Sheet>
  );
}

function NewPurchase({
  cycle,
  row,
  base,
  onClose,
}: {
  cycle: CycleDto;
  row: CycleRowDto;
  base: CurrencyCode;
  onClose: () => void;
}) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const last = row.purchases.at(-1)?.unitCost;
  // Com quantidade, custo e moeda preenchidos, registrar é um toque só.
  const suggestion = last ?? row.estimatedUnitCost;
  const [values, change] = usePurchaseValues(
    {
      quantity: row.missing || 1,
      unitCostMinor: BigInt(suggestion?.amountMinor ?? 0),
      currency: asCurrency(suggestion?.currency, base),
    },
    cycle.suggestedRates,
  );
  const [key] = useState(() => crypto.randomUUID());
  const [problem, setProblem] = useState<string>();
  const buy = useMutation({
    mutationFn: (input: Parameters<typeof purchasingApi.buy>[1]) =>
      purchasingApi.buy(cycle.id, input, key),
    onSuccess: async ({ id }) => {
      await refresh();
      notify(`Compra de ${values.quantity} un. registrada.`, {
        label: 'Desfazer',
        run: () => {
          void purchasingApi
            .removePurchase(id)
            .then(refresh)
            .catch((error: Error) => notify(error.message));
        },
      });
      onClose();
    },
  });
  const preview = previewPurchase(row.demands, values.quantity);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = purchaseInput(row.productId, values, base);
    setProblem('problem' in result ? result.problem : undefined);
    if ('input' in result) buy.mutate(result.input);
  }

  return (
    <form noValidate className="mt-3 flex flex-col gap-3" onSubmit={submit}>
      <PurchaseFields values={values} base={base} onChange={change} />
      <div role="status" className="rounded-sm bg-surface-subtle p-2 text-[13px]">
        {preview.lines.length === 0 ? <p>Ninguém espera: fica como sobra.</p> : null}
        <ul>
          {preview.lines.map(({ demand, receives, stillPending }) => (
            <li key={demand.itemId} className="flex justify-between gap-3">
              <span className="truncate">
                {demand.customerName} <span className="text-text-muted">#{demand.orderNumber}</span>
              </span>
              <span className="shrink-0">
                recebe {receives}
                {stillPending > 0 ? `, faltará ${stillPending}` : ''}
              </span>
            </li>
          ))}
        </ul>
        {preview.lines.length > 0 && preview.surplus > 0 ? (
          <p>{preview.surplus} ficam como sobra.</p>
        ) : null}
        <p className="mt-1 text-xs text-text-muted">
          O pedido confirmado há mais tempo vem primeiro.
        </p>
      </div>
      <FormError message={problem ?? buy.error?.message} />
      <Button type="submit" variant="primary" disabled={buy.isPending}>
        {buy.isPending ? 'Registrando…' : 'Registrar compra'}
      </Button>
    </form>
  );
}

function EditPurchase({
  purchase,
  base,
  rates,
  onDone,
}: {
  purchase: PurchaseDto;
  base: CurrencyCode;
  rates: CycleDto['suggestedRates'];
  onDone: () => void;
}) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const currency = asCurrency(purchase.unitCost.currency, base);
  const [values, change] = usePurchaseValues(
    {
      quantity: purchase.quantity,
      unitCostMinor: BigInt(purchase.unitCost.amountMinor),
      currency,
    },
    { ...rates, [currency]: purchase.exchangeRate },
  );
  const [problem, setProblem] = useState<string>();
  const save = useMutation({
    mutationFn: (input: Parameters<typeof purchasingApi.updatePurchase>[1]) =>
      purchasingApi.updatePurchase(purchase.id, input),
    onSuccess: async () => {
      await refresh();
      notify('Compra corrigida.');
      onDone();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = purchaseInput('', values, base);
    setProblem('problem' in result ? result.problem : undefined);
    // O produto da compra não muda: a API ignora o campo.
    if ('input' in result) save.mutate(result.input);
  }

  return (
    <form noValidate className="mt-3 flex flex-col gap-3" onSubmit={submit}>
      <h3 className="font-semibold">Corrigir compra</h3>
      <PurchaseFields values={values} base={base} onChange={change} />
      <FormError message={problem ?? save.error?.message} />
      <div className="flex gap-2 *:flex-1">
        <Button onClick={onDone}>Voltar</Button>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          Salvar compra
        </Button>
      </div>
    </form>
  );
}

function Demands({ row, editable }: { row: CycleRowDto; editable: boolean }) {
  const [moving, setMoving] = useState<string | null>(null);
  if (row.demands.length === 0) return null;
  return (
    <section aria-label="Pedidos">
      <h3 className={heading}>Pedidos</h3>
      <ul className="divide-y divide-border">
        {row.demands.map((demand) => {
          const movable = demand.allocated - demand.delivered;
          const targets = row.demands.filter(
            (other) => other.itemId !== demand.itemId && other.pending > 0,
          );
          return (
            <li key={demand.itemId} className="py-2 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <Link
                    href={`/pedidos/${demand.orderId}`}
                    className="block truncate font-semibold"
                  >
                    {demand.customerName} #{demand.orderNumber}
                  </Link>
                  <span className="text-xs text-text-muted">
                    {demand.allocated} de {demand.quantity}{' '}
                    {demand.allocated === 1 ? 'comprado' : 'comprados'}
                    {demand.delivered > 0
                      ? `, ${demand.delivered} ${demand.delivered === 1 ? 'entregue' : 'entregues'}`
                      : ''}
                  </span>
                </span>
                {editable && movable > 0 && targets.length > 0 ? (
                  <Button variant="ghost" onClick={() => setMoving(demand.itemId)}>
                    Mover
                  </Button>
                ) : null}
              </div>
              {moving === demand.itemId && movable > 0 && targets.length > 0 ? (
                <Move
                  from={demand}
                  movable={movable}
                  targets={targets}
                  onDone={() => setMoving(null)}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Move({
  from,
  movable,
  targets,
  onDone,
}: {
  from: DemandDto;
  movable: number;
  targets: DemandDto[];
  onDone: () => void;
}) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const [targetId, setTargetId] = useState(targets[0]!.itemId);
  const target = targets.find((demand) => demand.itemId === targetId) ?? targets[0]!;
  const max = Math.min(movable, target.pending);
  const [quantity, setQuantity] = useState(1);
  const move = useMutation({
    mutationFn: () =>
      purchasingApi.move({
        fromItemId: from.itemId,
        toItemId: target.itemId,
        quantity: Math.min(quantity, max),
      }),
    onSuccess: async () => {
      await refresh();
      notify('Unidades movidas.');
      onDone();
    },
  });

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-sm bg-surface-subtle p-2">
      <Field label="Passar para">
        <select
          className={controlClass}
          value={target.itemId}
          onChange={(event) => setTargetId(event.target.value)}
        >
          {targets.map((demand) => (
            <option key={demand.itemId} value={demand.itemId}>
              {demand.customerName} #{demand.orderNumber} (espera {demand.pending})
            </option>
          ))}
        </select>
      </Field>
      <div className="flex items-center justify-between gap-2">
        <QuantityStepper
          label="Unidades a mover"
          value={Math.min(quantity, max)}
          max={max}
          onChange={setQuantity}
        />
        <div className="flex gap-1">
          <Button variant="ghost" onClick={onDone}>
            Voltar
          </Button>
          <Button disabled={move.isPending} onClick={() => move.mutate()}>
            Confirmar
          </Button>
        </div>
      </div>
      <FormError message={move.error?.message} />
    </div>
  );
}

function Purchases({
  row,
  base,
  editable,
  onEdit,
}: {
  row: CycleRowDto;
  base: CurrencyCode;
  editable: boolean;
  onEdit: (purchase: PurchaseDto) => void;
}) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const remove = useMutation({
    mutationFn: purchasingApi.removePurchase,
    onSuccess: async () => {
      await refresh();
      notify('Compra excluída.');
    },
  });
  return (
    <section aria-label="Compras">
      <h3 className={heading}>Compras</h3>
      <ul className="divide-y divide-border">
        {row.purchases.map((purchase) => (
          <li key={purchase.id} className="py-2 text-[13px]">
            <div className="flex justify-between gap-3">
              <span>
                {purchase.quantity} ×{' '}
                {amountIn(purchase.unitCost.currency)(purchase.unitCost.amountMinor)}
                <span className="block text-xs text-text-muted">
                  {formatDate(new Date(purchase.purchasedAt), new Date())}
                  {purchase.unitCost.currency === base
                    ? ''
                    : ` · taxa ${purchase.exchangeRate.replace('.', ',')}`}
                </span>
              </span>
              <span className="font-mono text-xs">{amountIn(base)(purchase.costMinor)}</span>
            </div>
            {editable ? (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" onClick={() => onEdit(purchase)}>
                  Corrigir
                </Button>
                <Button
                  variant="ghost"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm('Excluir esta compra? As unidades saem dos pedidos.')) {
                      remove.mutate(purchase.id);
                    }
                  }}
                >
                  Excluir
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <FormError message={remove.error?.message} />
    </section>
  );
}

function Options({ cycle, row, base }: { cycle: CycleDto; row: CycleRowDto; base: CurrencyCode }) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const [cost, setCost] = useState(BigInt(row.estimatedUnitCost?.amountMinor ?? 0));
  const [currency, setCurrency] = useState(asCurrency(row.estimatedUnitCost?.currency, base));
  const update = useMutation({
    mutationFn: (input: Parameters<typeof purchasingApi.updateProduct>[2]) =>
      purchasingApi.updateProduct(cycle.id, row.productId, input),
    onSuccess: async () => {
      await refresh();
      notify('Lista atualizada.');
    },
  });
  return (
    <section aria-label="Estimativa e disponibilidade" className="flex flex-col gap-2">
      <h3 className={`${heading} mb-0`}>Estimativa nesta lista</h3>
      <div className="flex items-end gap-2">
        <select
          aria-label="Moeda da estimativa"
          className={`${controlClass} w-24! shrink-0`}
          value={currency}
          onChange={(event) => setCurrency(event.target.value as CurrencyCode)}
        >
          {SUPPORTED_CURRENCIES.map((code) => (
            <option key={code}>{code}</option>
          ))}
        </select>
        <div className="min-w-0 flex-1">
          <MoneyInput
            label="Custo estimado nesta lista"
            currency={currency}
            value={cost}
            onChange={setCost}
          />
        </div>
        <Button
          disabled={update.isPending}
          onClick={() =>
            update.mutate({
              estimatedCost: cost > 0n ? { amountMinor: String(cost), currency } : null,
            })
          }
        >
          Salvar
        </Button>
      </div>
      <Button
        variant="ghost"
        className="self-start"
        disabled={update.isPending}
        onClick={() => update.mutate({ unavailable: !row.unavailable })}
      >
        {row.unavailable ? 'Voltou a estar disponível' : 'Marcar como indisponível'}
      </Button>
      <FormError message={update.error?.message} />
    </section>
  );
}
