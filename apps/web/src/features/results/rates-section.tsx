'use client';

import type { CurrencyRatesDto } from '@ordely/contracts';
import { type CurrencyCode, SUPPORTED_CURRENCIES } from '@ordely/domain';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { parseRateInput } from '@/features/purchasing/list-logic';
import { useRefreshPurchasing } from '@/features/purchasing/refresh';
import { QueryState, Section } from '@/features/settings/section';
import { RATES_KEY, resultsApi } from './api';

const names = new Intl.DisplayNames('pt-BR', { type: 'currency' });
const local = (rate: string | undefined) => rate?.replace('.', ',') ?? '';

export function RatesSection({ base }: { base: CurrencyCode }) {
  const rates = useQuery({ queryKey: RATES_KEY, queryFn: resultsApi.rates });
  return (
    <Section title="Taxas de câmbio">
      <p className="border-b border-border px-4 pb-3 text-xs text-text-muted md:px-5">
        Sugestão para compras, despesas e estimativas. Em branco, vale a última taxa usada. Compras
        já registradas não mudam.
      </p>
      {rates.data ? (
        <ul className="divide-y divide-border">
          {SUPPORTED_CURRENCIES.filter((code) => code !== base).map((code) => (
            <RateRow key={code} code={code} base={base} rates={rates.data} />
          ))}
        </ul>
      ) : (
        <QueryState error={rates.error} onRetry={() => rates.refetch()} />
      )}
    </Section>
  );
}

function RateRow({
  code,
  base,
  rates,
}: {
  code: CurrencyCode;
  base: CurrencyCode;
  rates: CurrencyRatesDto;
}) {
  const notify = useToast();
  const refresh = useRefreshPurchasing();
  const saved = local(rates.configured[code]);
  const [text, setText] = useState(saved);
  const [problem, setProblem] = useState<string>();
  const save = useMutation({
    mutationFn: (rate: string | null) => resultsApi.setRate({ currency: code, rate }),
    onSuccess: async () => {
      await refresh();
      notify('Taxa salva.');
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const rate = text.trim() ? parseRateInput(text) : null;
    const invalid = text.trim() && !rate;
    setProblem(invalid ? 'Informe uma taxa como 5,43.' : undefined);
    if (!invalid) save.mutate(rate);
  }
  const last = rates.configured[code] ? undefined : rates.suggested[code];
  return (
    <li className="px-4 py-2.5 md:px-5">
      <form noValidate className="flex items-center gap-2" onSubmit={submit}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">1 {code}</span>
          <span className="block truncate text-xs text-text-muted">
            {names.of(code)}
            {last ? ` · última: ${local(last)}` : ''}
          </span>
        </span>
        <Input
          aria-label={`Taxa de ${code} em ${base}`}
          inputMode="decimal"
          className="w-28! text-right"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" disabled={save.isPending || text === saved}>
          Salvar
        </Button>
      </form>
      <FormError message={problem ?? save.error?.message} />
    </li>
  );
}
