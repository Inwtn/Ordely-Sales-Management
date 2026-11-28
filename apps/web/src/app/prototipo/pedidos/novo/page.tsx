'use client';

import { money, percentageOf } from '@ordely/domain';
import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Field, Input, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { formatMoney } from '@/lib/format';
import { type PaymentMethod, paymentMethodLabels } from '@/prototype/model';
import type { NewOrderItem } from '@/prototype/reducer';
import { PROTOTYPE_NOW } from '@/prototype/seed';
import { leftoverQuantity } from '@/prototype/selectors';
import { usePrototype } from '@/prototype/store-provider';

const brl = (minor: bigint) => formatMoney(money(minor, 'BRL'));
const PERCENT_PATTERN = /^\d{1,3}(,\d{1,2})?$/;

export default function NewOrderPrototypePage() {
  const { state, dispatch, notify } = usePrototype();
  const router = useRouter();
  const idBase = useId();
  const startedAt = useRef<number | null>(null);
  const sequence = useRef(0);

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [items, setItems] = useState<NewOrderItem[]>([]);
  const [discountKind, setDiscountKind] = useState<'value' | 'percent'>('value');
  const [discountValue, setDiscountValue] = useState(0n);
  const [discountPercent, setDiscountPercent] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [advance, setAdvance] = useState(0n);
  const [method, setMethod] = useState<PaymentMethod>('pix');
  const [error, setError] = useState<string | null>(null);

  const newId = (prefix: string) =>
    `${prefix}-${idBase}-${state.nextOrderNumber}-${++sequence.current}`;

  const subtotal = items.reduce(
    (total, item) => total + item.unitPriceMinor * BigInt(item.quantity),
    0n,
  );
  const validPercent = discountPercent === '' || PERCENT_PATTERN.test(discountPercent);
  const basisPoints =
    discountPercent && validPercent
      ? Math.round(Number(discountPercent.replace(',', '.')) * 100)
      : 0;
  const discount =
    discountKind === 'value'
      ? discountValue
      : percentageOf(money(subtotal, 'BRL'), basisPoints).amountMinor;
  const total = subtotal - discount;
  const customer = state.customers.find((c) => c.id === customerId);

  function addItem(productId: string, price: bigint) {
    setError(null);
    setItems((current) => {
      if (current.some((item) => item.productId === productId)) {
        return current.map((item) =>
          item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...current, { productId, quantity: 1, unitPriceMinor: price, useLeftover: false }];
    });
  }

  const patchItem = (productId: string, patch: Partial<NewOrderItem>) =>
    setItems((current) =>
      current.map((item) => (item.productId === productId ? { ...item, ...patch } : item)),
    );

  function submit(draft: boolean) {
    const problem = !customerId
      ? 'Escolha ou crie o cliente.'
      : items.length === 0
        ? 'Adicione ao menos um produto.'
        : !draft && items.some((item) => item.unitPriceMinor === 0n)
          ? 'Informe o preço de todos os produtos.'
          : !validPercent || basisPoints > 10_000
            ? 'Informe um percentual entre 0 e 100.'
            : total < 0n
              ? 'O desconto não pode ser maior que o subtotal.'
              : advance > total
                ? 'O adiantamento não pode ser maior que o total.'
                : null;
    if (problem || !customerId) {
      setError(problem);
      return;
    }

    const id = newId('order');
    dispatch({
      type: 'createOrder',
      id,
      customerId,
      draft,
      items,
      discountMinor: discount,
      expectedDate: expectedDate || null,
      notes,
      advance: draft ? null : { amountMinor: advance, method },
      at: PROTOTYPE_NOW,
    });
    const seconds = startedAt.current
      ? Math.round((performance.now() - startedAt.current) / 1000)
      : 0;
    notify(`${draft ? 'Rascunho' : 'Pedido'} #${state.nextOrderNumber} salvo em ${seconds} s.`);
    router.push(`/prototipo/pedidos/${id}`);
  }

  return (
    <div
      className="mx-auto max-w-[640px]"
      onFocusCapture={() => {
        startedAt.current ??= performance.now();
      }}
    >
      <PageHeader title="Novo pedido">
        <Button variant="ghost" onClick={() => router.back()}>
          Cancelar
        </Button>
      </PageHeader>

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-medium text-text-muted">Cliente</h2>
        {customer ? (
          <div className="flex min-h-11 items-center justify-between gap-3 border-y border-border">
            <span className="truncate text-[16px] font-medium">{customer.name}</span>
            <Button variant="ghost" onClick={() => setCustomerId(null)}>
              Trocar
            </Button>
          </div>
        ) : (
          <Combobox
            label="Cliente"
            placeholder="Nome do cliente"
            options={state.customers.map((c) => ({ id: c.id, label: c.name }))}
            onSelect={(id) => {
              setCustomerId(id);
              setError(null);
            }}
            onCreate={(name) => {
              const id = newId('customer');
              dispatch({ type: 'createCustomer', id, name });
              setCustomerId(id);
              setError(null);
            }}
          />
        )}
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-medium text-text-muted">Produtos</h2>
        {items.length > 0 ? (
          <ul className="mb-3 divide-y divide-border border-y border-border">
            {items.map((item) => {
              const product = state.products.find((p) => p.id === item.productId);
              if (!product) return null;
              const leftover = leftoverQuantity(state, product.id);
              return (
                <li key={product.id} className="py-3">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block text-[16px] leading-6">{product.name}</span>
                      <span className="font-mono text-xs text-text-muted">{product.sku}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remover ${product.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center text-text-muted md:h-8 md:w-8"
                      onClick={() =>
                        setItems((current) => current.filter((i) => i.productId !== product.id))
                      }
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <QuantityStepper
                      label={`Quantidade de ${product.name}`}
                      value={item.quantity}
                      onChange={(quantity) => patchItem(product.id, { quantity })}
                    />
                    <div className="min-w-0 flex-1">
                      <MoneyInput
                        label={`Preço de ${product.name}`}
                        currency="BRL"
                        value={item.unitPriceMinor}
                        onChange={(unitPriceMinor) => patchItem(product.id, { unitPriceMinor })}
                      />
                    </div>
                  </div>
                  {leftover > 0 ? (
                    <label className="mt-2 flex min-h-11 items-center gap-2 rounded-sm bg-accent-subtle px-3 text-[13px] md:min-h-8">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[var(--accent)]"
                        checked={item.useLeftover}
                        onChange={(event) =>
                          patchItem(product.id, { useLeftover: event.target.checked })
                        }
                      />
                      Usar sobra: {leftover} un. disponíveis
                    </label>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        <Combobox
          label="Adicionar produto"
          placeholder="Adicionar produto"
          options={state.products.map((p) => ({
            id: p.id,
            label: p.name,
            detail: brl(p.suggestedPriceMinor),
          }))}
          onSelect={(id) => {
            const product = state.products.find((p) => p.id === id);
            if (product) addItem(id, product.suggestedPriceMinor);
          }}
          onCreate={(name) => {
            const id = newId('product');
            dispatch({ type: 'createProduct', id, name });
            addItem(id, 0n);
          }}
        />
      </section>

      <details className="border-t border-border">
        <summary className="flex min-h-11 cursor-pointer items-center text-accent">
          Mais detalhes
        </summary>
        <div className="flex flex-col gap-3 pb-4">
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <Field label="Desconto em">
              <select
                className={controlClass}
                value={discountKind}
                onChange={(event) => setDiscountKind(event.target.value as 'value' | 'percent')}
              >
                <option value="value">R$</option>
                <option value="percent">%</option>
              </select>
            </Field>
            <Field label="Desconto">
              {discountKind === 'value' ? (
                <MoneyInput
                  label="Desconto"
                  currency="BRL"
                  value={discountValue}
                  onChange={setDiscountValue}
                />
              ) : (
                <Input
                  inputMode="decimal"
                  value={discountPercent}
                  aria-invalid={!validPercent}
                  onChange={(event) => setDiscountPercent(event.target.value.trim())}
                />
              )}
            </Field>
          </div>
          <Field label="Previsão de atendimento">
            <Input
              type="date"
              value={expectedDate}
              onChange={(event) => setExpectedDate(event.target.value)}
            />
          </Field>
          <Field label="Observações">
            <textarea
              className={`${controlClass} h-20! py-2`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Field>
        </div>
      </details>

      <details className="border-y border-border">
        <summary className="flex min-h-11 cursor-pointer items-center text-accent">
          Registrar adiantamento
        </summary>
        <div className="grid grid-cols-2 gap-3 pb-4">
          <Field label="Valor recebido">
            <MoneyInput label="Adiantamento" currency="BRL" value={advance} onChange={setAdvance} />
          </Field>
          <Field label="Forma">
            <select
              className={controlClass}
              value={method}
              onChange={(event) => setMethod(event.target.value as PaymentMethod)}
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

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
        {error ? (
          <p role="alert" className="mb-2 text-[13px] text-danger">
            {error}
          </p>
        ) : null}
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-text-muted">
            Total{discount > 0n ? ` (desconto de ${brl(discount)})` : ''}
          </span>
          <span className="text-[28px] font-medium leading-8">{brl(total)}</span>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => submit(true)}>Salvar rascunho</Button>
          <Button variant="primary" className="flex-1" onClick={() => submit(false)}>
            Confirmar pedido
          </Button>
        </div>
      </div>
    </div>
  );
}
