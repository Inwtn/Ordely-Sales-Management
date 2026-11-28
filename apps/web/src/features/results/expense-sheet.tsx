'use client';

import { type CurrencyCode, SUPPORTED_CURRENCIES } from '@ordely/domain';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { parseRateInput } from '@/features/purchasing/list-logic';
import type { Rates } from '@/features/purchasing/purchase-fields';
import { useRefreshPurchasing } from '@/features/purchasing/refresh';
import { resultsApi } from './api';

const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

/** Frete, taxas, passagem, hospedagem: de uma lista ou geral. */
export function ExpenseSheet({
  cycleId,
  base,
  rates,
  onClose,
}: {
  cycleId: string | null;
  base: CurrencyCode;
  rates: Rates;
  onClose: () => void;
}) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const [description, setDescription] = useState('');
  const [value, setValue] = useState(0n);
  const [currency, setCurrency] = useState(base);
  const [rate, setRate] = useState('');
  const [date, setDate] = useState(today);
  const [problem, setProblem] = useState<string>();
  const [key] = useState(() => crypto.randomUUID());
  const save = useMutation({
    mutationFn: (exchangeRate: string | undefined) =>
      resultsApi.addExpense(
        {
          cycleId,
          description,
          amount: { amountMinor: String(value), currency },
          ...(exchangeRate ? { exchangeRate } : {}),
          incurredOn: date,
        },
        key,
      ),
    onSuccess: async () => {
      await refresh();
      notify('Despesa registrada.');
      onClose();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const exchangeRate = currency === base ? undefined : parseRateInput(rate);
    const found = !description.trim()
      ? 'Descreva a despesa.'
      : value === 0n
        ? 'Informe o valor.'
        : exchangeRate === null
          ? 'Informe a taxa de câmbio.'
          : !date
            ? 'Informe a data.'
            : undefined;
    setProblem(found);
    if (!found) save.mutate(exchangeRate ?? undefined);
  }

  return (
    <Sheet
      open
      title={cycleId ? 'Despesa da lista' : 'Despesa geral'}
      onClose={onClose}
      footer={
        <Button type="submit" form="expense" variant="primary" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Registrar despesa'}
        </Button>
      }
    >
      <form id="expense" noValidate className="flex flex-col gap-3" onSubmit={submit}>
        <p className="text-text-muted">
          {cycleId
            ? 'Entra no custo dos pedidos desta lista, na proporção do que foi comprado para cada um.'
            : 'Não entra no custo de nenhum pedido: aparece no resultado do período.'}
        </p>
        <Field label="Descrição">
          <Input
            maxLength={120}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <div className="grid grid-cols-[96px_1fr] gap-2">
          <Field label="Moeda">
            <select
              className={controlClass}
              value={currency}
              onChange={(event) => {
                const next = event.target.value as CurrencyCode;
                setCurrency(next);
                setRate(rates[next]?.replace('.', ',') ?? '');
              }}
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </Field>
          <Field label="Valor">
            <MoneyInput label="Valor" currency={currency} value={value} onChange={setValue} />
          </Field>
        </div>
        {currency === base ? null : (
          <Field label={`Taxa: 1 ${currency} em ${base}`}>
            <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
          </Field>
        )}
        <Field label="Data">
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <FormError message={problem ?? save.error?.message} />
      </form>
    </Sheet>
  );
}
