'use client';

import {
  type CurrencyCode,
  convert,
  money,
  parseExchangeRate,
  planAllocation,
} from '@ordely/domain';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Sheet } from '@/components/ui/sheet';
import { formatMoney } from '@/lib/format';
import { PROTOTYPE_NOW } from './seed';
import { BASE_CURRENCY, type PurchaseRow, SUGGESTED_USD_RATE, pendingDemands } from './selectors';
import { usePrototype } from './store-provider';

const RATE_PATTERN = /^\d+(,\d{1,10})?$/;
const SUGGESTED_RATES: Record<'USD' | 'BRL' | 'PYG', string> = {
  USD: SUGGESTED_USD_RATE.replace('.', ','),
  BRL: '1',
  PYG: '0,00072',
};
type PurchaseCurrency = keyof typeof SUGGESTED_RATES;

export function PurchaseSheet({ row, onClose }: { row: PurchaseRow | null; onClose: () => void }) {
  if (!row) return null;
  // A chave reinicia o formulário a cada produto aberto.
  return <PurchaseForm key={row.product.id} row={row} onClose={onClose} />;
}

function PurchaseForm({ row, onClose }: { row: PurchaseRow; onClose: () => void }) {
  const { state, dispatch, notify } = usePrototype();
  const [quantity, setQuantity] = useState(Math.max(1, row.missing));
  const [currency, setCurrency] = useState<PurchaseCurrency>('USD');
  const [unitCost, setUnitCost] = useState(row.product.estimatedCostUsdMinor ?? 0n);
  const [rateText, setRateText] = useState(SUGGESTED_RATES.USD);

  const demands = pendingDemands(state, row.product.id);
  const plan = planAllocation(demands, quantity);
  const excess = quantity - plan.reduce((total, entry) => total + entry.quantity, 0);
  const validRate = RATE_PATTERN.test(rateText) && Number(rateText.replace(',', '.')) > 0;
  const exchangeRate = rateText.replace(',', '.');
  const converted =
    validRate && unitCost > 0n
      ? convert(
          money(unitCost * BigInt(quantity), currency as CurrencyCode),
          BASE_CURRENCY,
          parseExchangeRate(exchangeRate),
        )
      : null;
  const unavailable = state.unavailableProductIds.includes(row.product.id);

  const problem = !validRate
    ? 'Informe a taxa de conversão.'
    : unitCost === 0n
      ? 'Informe o custo unitário para registrar.'
      : null;

  function submit() {
    const purchaseId = `purchase-${state.nextId}`;
    dispatch({
      type: 'registerPurchase',
      productId: row.product.id,
      quantity,
      unitCostMinor: unitCost,
      currency,
      exchangeRate,
      at: PROTOTYPE_NOW,
    });
    notify(
      `Compra registrada: ${quantity} × ${row.product.name}.${excess > 0 ? ` ${excess} em sobra.` : ''}`,
      {
        label: 'Desfazer',
        run: () => dispatch({ type: 'undoPurchase', purchaseId, at: PROTOTYPE_NOW }),
      },
    );
    onClose();
  }

  return (
    <Sheet
      open
      title={row.product.name}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <p aria-live="polite" className="text-xs text-danger empty:hidden">
            {problem}
          </p>
          <Button variant="primary" disabled={problem !== null} onClick={submit}>
            Registrar compra
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-text-muted">Quantidade comprada</span>
            <QuantityStepper label="Quantidade comprada" value={quantity} onChange={setQuantity} />
          </div>
          <p className="text-right text-xs text-text-muted">
            Falta comprar
            <span className="block text-[28px] font-medium leading-8 text-text">{row.missing}</span>
          </p>
        </div>

        <div className="grid grid-cols-[1fr_110px] gap-3">
          <Field label="Custo unitário">
            <MoneyInput
              label="Custo unitário"
              value={unitCost}
              currency={currency}
              onChange={setUnitCost}
            />
          </Field>
          <Field label="Moeda">
            <select
              className={controlClass}
              value={currency}
              onChange={(event) => {
                const next = event.target.value as PurchaseCurrency;
                setCurrency(next);
                setRateText(SUGGESTED_RATES[next]);
              }}
            >
              <option value="USD">USD</option>
              <option value="PYG">PYG</option>
              <option value="BRL">BRL</option>
            </select>
          </Field>
        </div>

        {currency !== BASE_CURRENCY ? (
          <Field
            label={`Taxa: 1 ${currency} em reais`}
            hint={
              validRate
                ? converted
                  ? `Total: ${formatMoney(converted)}`
                  : null
                : 'Informe uma taxa maior que zero, como 5,42'
            }
          >
            <Input
              name="taxa"
              autoComplete="off"
              inputMode="decimal"
              value={rateText}
              aria-invalid={!validRate}
              onChange={(event) => setRateText(event.target.value.trim())}
            />
          </Field>
        ) : null}

        <section aria-label="Pedidos relacionados">
          <h3 className="mb-1 text-xs font-medium text-text-muted">
            Quem recebe, do pedido mais antigo para o mais novo
          </h3>
          <ul className="divide-y divide-border border-y border-border">
            {row.linked.map((link) => {
              const receives = plan.find((entry) => entry.itemId === link.itemId)?.quantity ?? 0;
              return (
                <li
                  key={link.itemId}
                  className="flex min-h-11 items-center justify-between gap-3 py-1"
                >
                  <Link href={`/prototipo/pedidos/${link.orderId}`} className="min-w-0">
                    <span className="block truncate">{link.customerName}</span>
                    <span className="font-mono text-xs text-text-muted">#{link.orderNumber}</span>
                  </Link>
                  <span className="shrink-0 text-right">
                    {link.allocated}/{link.quantity}
                    {receives > 0 ? (
                      <span className="block text-xs font-medium text-accent-text">
                        +{receives} agora
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
            {row.linked.length === 0 ? (
              <li className="py-3 text-text-muted">Nenhum pedido esperando este produto.</li>
            ) : null}
          </ul>
          {excess > 0 ? (
            <p className="mt-2 text-xs text-text-muted">
              {excess} un. ficam disponíveis como sobra.
            </p>
          ) : null}
        </section>

        <Button
          variant="ghost"
          className="-ml-3 self-start"
          onClick={() => {
            dispatch({ type: 'toggleUnavailable', productId: row.product.id });
            onClose();
          }}
        >
          {unavailable ? 'Marcar como disponível' : 'Marcar como indisponível'}
        </Button>
      </div>
    </Sheet>
  );
}
