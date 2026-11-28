'use client';

import type { PurchaseInput } from '@ordely/contracts';
import { type CurrencyCode, SUPPORTED_CURRENCIES } from '@ordely/domain';
import { useState } from 'react';
import { Field, Input, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { parseRateInput } from './list-logic';

export interface PurchaseValues {
  quantity: number;
  unitCostMinor: bigint;
  currency: CurrencyCode;
  rate: string;
}

export type Rates = Partial<Record<string, string>>;

export function usePurchaseValues(initial: Omit<PurchaseValues, 'rate'>, rates: Rates) {
  const [values, setValues] = useState<PurchaseValues>(() => ({
    ...initial,
    rate: rates[initial.currency]?.replace('.', ',') ?? '',
  }));
  const change = (patch: Partial<PurchaseValues>) =>
    setValues((current) => ({
      ...current,
      ...patch,
      // Trocar a moeda traz a última taxa usada nela.
      ...(patch.currency ? { rate: rates[patch.currency]?.replace('.', ',') ?? '' } : {}),
    }));
  return [values, change] as const;
}

/** O que falta para enviar, ou os dados prontos. */
export function purchaseInput(
  productId: string,
  values: PurchaseValues,
  base: CurrencyCode,
): { problem: string } | { input: PurchaseInput } {
  if (values.quantity < 1) return { problem: 'Informe a quantidade.' };
  if (values.unitCostMinor === 0n) return { problem: 'Informe o custo de cada unidade.' };
  const rate = values.currency === base ? undefined : parseRateInput(values.rate);
  if (rate === null) return { problem: 'Informe a taxa de câmbio.' };
  return {
    input: {
      productId,
      quantity: values.quantity,
      unitCost: { amountMinor: String(values.unitCostMinor), currency: values.currency },
      ...(rate ? { exchangeRate: rate } : {}),
    },
  };
}

export function PurchaseFields({
  values,
  base,
  onChange,
}: {
  values: PurchaseValues;
  base: CurrencyCode;
  onChange: (patch: Partial<PurchaseValues>) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-[96px_1fr] gap-2">
        <Field label="Quantidade">
          <Input
            inputMode="numeric"
            className="text-center"
            value={values.quantity || ''}
            onFocus={(event) => event.target.select()}
            onChange={(event) =>
              onChange({ quantity: Number(event.target.value.replace(/\D/g, '').slice(0, 5)) })
            }
          />
        </Field>
        <Field label="Custo de cada unidade">
          <MoneyInput
            label="Custo de cada unidade"
            currency={values.currency}
            value={values.unitCostMinor}
            onChange={(unitCostMinor) => onChange({ unitCostMinor })}
          />
        </Field>
      </div>
      <div className="grid grid-cols-[96px_1fr] gap-2">
        <Field label="Moeda">
          <select
            className={controlClass}
            value={values.currency}
            onChange={(event) => onChange({ currency: event.target.value as CurrencyCode })}
          >
            {SUPPORTED_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </Field>
        {values.currency === base ? null : (
          <Field label={`Taxa: 1 ${values.currency} em ${base}`}>
            <Input
              inputMode="decimal"
              value={values.rate}
              onChange={(event) => onChange({ rate: event.target.value })}
            />
          </Field>
        )}
      </div>
    </>
  );
}
