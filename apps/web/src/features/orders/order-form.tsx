'use client';

import type { OrderDto, PaymentMethodDto, ProductDto } from '@ordely/contracts';
import { itemSubtotal } from '@ordely/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Summary } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { useToast } from '@/components/ui/toast';
import { useSession } from '@/features/session/session-gate';
import { ApiError } from '@/lib/api';
import { ORDERS_KEY, orderKey, ordersApi } from './api';
import {
  type DiscountValues,
  type DraftItem,
  NO_DISCOUNT,
  discountInput,
  draftItemsOf,
  itemInput,
  problemWith,
  totalsOf,
} from './form-values';
import { amountIn, asCurrency, paymentMethodLabels } from './labels';
import { CustomerPicker, ProductPicker } from './pickers';

const errorMessage = (error: Error) =>
  error instanceof ApiError ? (error.fields[0]?.message ?? error.message) : error.message;

/** Uma tela só para o pedido novo e para a edição. */
export function OrderForm({ order }: { order?: OrderDto }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const notify = useToast();
  const { organization } = useSession();
  const currency = asCurrency(order?.currency ?? organization.baseCurrency);
  const amount = amountIn(currency);

  const [customer, setCustomer] = useState(order?.customer ?? null);
  const [items, setItems] = useState<DraftItem[]>(() => (order ? draftItemsOf(order) : []));
  const [discount, setDiscount] = useState<DiscountValues>(() => ({
    ...NO_DISCOUNT,
    amountMinor: BigInt(order?.discountMinor ?? 0),
  }));
  const [discountTouched, setDiscountTouched] = useState(false);
  const [expectedDate, setExpectedDate] = useState(order?.expectedDate ?? '');
  const [notes, setNotes] = useState(order?.notes ?? '');
  const [advance, setAdvance] = useState(0n);
  const [method, setMethod] = useState<PaymentMethodDto>('pix');
  const [problem, setProblem] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  // O item recém-adicionado sem preço recebe o cursor: é o próximo dado a informar.
  const [pricing, setPricing] = useState<string | null>(null);
  // Uma chave por pedido: um toque duplo ou uma rede instável não criam dois.
  const [key] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = <Value,>(set: (value: Value) => void) => {
    return (value: Value) => {
      set(value);
      setDirty(true);
      setProblem(null);
    };
  };
  const changeItems = change(setItems);
  const changeDiscount = (patch: Partial<DiscountValues>) => {
    setDiscountTouched(true);
    change(setDiscount)({ ...discount, ...patch });
  };
  const patchItem = (itemKey: string, patch: Partial<DraftItem>) =>
    changeItems(items.map((item) => (item.key === itemKey ? { ...item, ...patch } : item)));

  function addProduct(product: ProductDto) {
    setDirty(true);
    setProblem(null);
    const itemKey = crypto.randomUUID();
    const price = BigInt(product.suggestedPriceMinor ?? 0);
    if (price === 0n) setPricing(itemKey);
    setItems((current) => {
      const existing = current.find((item) => item.productId === product.id);
      if (existing) {
        return current.map((item) =>
          item === existing ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      const added = { productId: product.id, name: product.name, sku: product.sku };
      return [
        ...current,
        { ...added, key: itemKey, quantity: 1, unitPriceMinor: price, minimum: 1 },
      ];
    });
  }

  function removeItem(removed: DraftItem) {
    changeItems(items.filter((item) => item.key !== removed.key));
    notify(`${removed.name} removido do pedido.`, {
      label: 'Desfazer',
      run: () =>
        setItems((current) =>
          current.some((item) => item.productId === removed.productId)
            ? current
            : [...current, removed],
        ),
    });
  }

  const totals = totalsOf(items, discount);

  const save = useMutation({
    mutationFn: (draft: boolean) => {
      const shared = {
        customerId: customer!.id,
        items: items.map(itemInput),
        expectedDate: expectedDate || null,
        notes,
      };
      if (order) {
        return ordersApi.update(
          order.id,
          { ...shared, ...(discountTouched ? { discount: discountInput(discount) } : {}) },
          order.version,
        );
      }
      return ordersApi.create(
        {
          ...shared,
          discount: discountInput(discount),
          draft,
          ...(advance > 0n ? { advance: { amountMinor: String(advance), method } } : {}),
        },
        key,
      );
    },
    onSuccess: async (saved) => {
      setDirty(false);
      queryClient.setQueryData(orderKey(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
      notify(
        order
          ? 'Pedido atualizado.'
          : `${saved.lifecycle === 'draft' ? 'Rascunho' : 'Pedido'} #${saved.number} salvo.`,
      );
      router.replace(`/pedidos/${saved.id}`);
    },
  });

  function submit(draft: boolean) {
    const found = problemWith({
      customerId: customer?.id,
      items,
      discount,
      advanceMinor: order ? 0n : advance,
      draft: order ? order.lifecycle === 'draft' : draft,
    });
    setProblem(found);
    if (!found) save.mutate(draft);
  }

  function leave() {
    if (!dirty || window.confirm('Descartar as alterações deste pedido?')) router.back();
  }

  const stale = save.error instanceof ApiError && save.error.code === 'ORDER_CHANGED';
  const message = problem ?? (save.error ? errorMessage(save.error) : null);

  return (
    <div className="mx-auto max-w-[640px] pb-36 md:pb-0">
      <Summary
        title={order ? `Editar pedido #${order.number}` : 'Novo pedido'}
        aside={
          <button
            type="button"
            className="h-11 px-2 text-[13px] font-semibold text-text md:h-8"
            onClick={leave}
          >
            Cancelar
          </button>
        }
      />

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-bold text-text-muted">Cliente</h2>
        {customer ? (
          <div className="flex min-h-12 items-center justify-between gap-3 rounded-sm border border-border-strong bg-surface pl-3 pr-1">
            <span className="truncate text-[16px] font-medium">{customer.name}</span>
            <Button variant="ghost" onClick={() => change(setCustomer)(null)}>
              Trocar
            </Button>
          </div>
        ) : (
          <CustomerPicker defaultOpen={!order && !dirty} onPick={change(setCustomer)} />
        )}
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-bold text-text-muted">Produtos</h2>
        {items.length > 0 ? (
          <ul className="-mx-4 mb-3 divide-y divide-border border-y border-border bg-surface px-4 md:mx-0 md:rounded-md md:border md:px-3">
            {items.map((item) => (
              <li key={item.key} className="py-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-5">{item.name}</span>
                    <span className="font-mono text-xs text-text-muted">{item.sku}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span className="font-mono text-[13px]">{amount(itemSubtotal(item))}</span>
                    <button
                      type="button"
                      aria-label={`Remover ${item.name}`}
                      className="flex h-11 w-11 items-center justify-center text-text-muted md:h-8 md:w-8"
                      onClick={() => removeItem(item)}
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <QuantityStepper
                    label={`Quantidade de ${item.name}`}
                    value={item.quantity}
                    min={item.minimum}
                    max={9999}
                    onChange={(quantity) => patchItem(item.key, { quantity })}
                  />
                  <div className="min-w-0 flex-1">
                    <MoneyInput
                      label={`Preço de ${item.name}`}
                      currency={currency}
                      autoFocus={item.key === pricing}
                      value={item.unitPriceMinor}
                      onChange={(unitPriceMinor) => patchItem(item.key, { unitPriceMinor })}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <ProductPicker currency={currency} onPick={addProduct} />
      </section>

      <details className="border-t border-border" open={Boolean(order)}>
        <summary className="flex min-h-11 cursor-pointer items-center text-accent-text">
          Mais detalhes
        </summary>
        <div className="flex flex-col gap-3 pb-4">
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <Field label="Desconto em">
              <select
                className={controlClass}
                value={discount.kind}
                onChange={(event) =>
                  changeDiscount({ kind: event.target.value as DiscountValues['kind'] })
                }
              >
                <option value="amount">{currency}</option>
                <option value="percent">%</option>
              </select>
            </Field>
            <Field label="Desconto">
              {discount.kind === 'amount' ? (
                <MoneyInput
                  label="Desconto"
                  currency={currency}
                  value={discount.amountMinor}
                  onChange={(amountMinor) => changeDiscount({ amountMinor })}
                />
              ) : (
                <Input
                  inputMode="decimal"
                  value={discount.percent}
                  onChange={(event) => changeDiscount({ percent: event.target.value.trim() })}
                />
              )}
            </Field>
          </div>
          <Field label="Previsão de atendimento">
            <Input
              type="date"
              value={expectedDate}
              onChange={(event) => change(setExpectedDate)(event.target.value)}
            />
          </Field>
          <Field label="Observações">
            <Textarea
              maxLength={1000}
              value={notes}
              onChange={(event) => change(setNotes)(event.target.value)}
            />
          </Field>
        </div>
      </details>

      {order ? null : (
        <details className="border-y border-border">
          <summary className="flex min-h-11 cursor-pointer items-center text-accent-text">
            Registrar adiantamento
          </summary>
          <div className="grid grid-cols-2 gap-3 pb-4">
            <Field label="Valor recebido">
              <MoneyInput
                label="Adiantamento"
                currency={currency}
                value={advance}
                onChange={change(setAdvance)}
              />
            </Field>
            <Field label="Forma">
              <select
                className={controlClass}
                value={method}
                onChange={(event) => setMethod(event.target.value as PaymentMethodDto)}
              >
                {Object.entries(paymentMethodLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </details>
      )}

      <div className="ink-surface fixed inset-x-0 bottom-0 z-10 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:static md:mt-6 md:rounded-md md:p-4">
        <p role="alert" className="mb-2 text-[13px] text-danger empty:hidden">
          {message}
        </p>
        {stale ? (
          <Button className="mb-2 w-full" onClick={() => window.location.reload()}>
            Recarregar o pedido
          </Button>
        ) : null}
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="text-text-muted">
            Total
            {totals && totals.discountMinor > 0n
              ? ` (desconto de ${amount(totals.discountMinor)})`
              : ''}
          </span>
          <span className="font-mono text-[30px] font-semibold leading-9 tracking-tighter text-accent-text">
            {totals ? amount(totals.totalMinor) : '–'}
          </span>
        </div>
        <div className="flex gap-2">
          {order ? null : (
            <Button disabled={save.isPending} onClick={() => submit(true)}>
              Salvar rascunho
            </Button>
          )}
          <Button
            variant="primary"
            className="flex-1"
            disabled={save.isPending}
            onClick={() => submit(false)}
          >
            {save.isPending ? 'Salvando…' : order ? 'Salvar alterações' : 'Confirmar pedido'}
          </Button>
        </div>
      </div>
    </div>
  );
}
