import type { CurrencyRatesDto } from '@ordely/contracts';
import {
  type CurrencyCode,
  type RateSource,
  defaultRateSource,
  quoteKindsFor,
} from '@ordely/domain';
import type { SelectOption } from '@/components/ui/select';
import { formatDate } from '@/lib/format';

const SOURCE_LABELS: Record<RateSource, { label: string; detail: string }> = {
  manual: { label: 'Digitada', detail: 'A taxa que você informar' },
  commercial: { label: 'Comercial', detail: 'Cotação do dia, atualizada sozinha' },
  tourism: { label: 'Turismo', detail: 'Cotação de casa de câmbio, atualizada sozinha' },
};

/** Só as cotações que existem para a moeda: turismo, por exemplo, só para dólar e euro. */
export function sourceOptions(code: CurrencyCode, base: CurrencyCode): SelectOption<RateSource>[] {
  return (['manual', ...quoteKindsFor(code, base)] as const).map((value) => ({
    value,
    ...SOURCE_LABELS[value],
  }));
}

export const localRate = (rate: string | null | undefined) => rate?.replace('.', ',') ?? '';

const time = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
});

/** A linha de apoio de cada moeda: de onde vem a taxa em uso, e quando. */
/** O que vale para a moeda: a escolha salva ou, sem ela, a comercial onde houver. */
export function rateSetting(code: CurrencyCode, base: CurrencyCode, rates: CurrencyRatesDto) {
  return (
    rates.settings[code] ?? {
      source: defaultRateSource(code, base),
      rate: null,
      markupPercent: '0',
    }
  );
}

export function rateStatus(
  code: CurrencyCode,
  base: CurrencyCode,
  rates: CurrencyRatesDto,
  now: Date,
): string {
  const setting = rateSetting(code, base, rates);
  const inUse = rates.suggested[code];
  if (setting.source === 'manual') {
    if (setting.rate) return '';
    return inUse ? `última usada: ${localRate(inUse)}` : '';
  }
  const quote = rates.quotes[code]?.[setting.source];
  if (!quote) {
    return inUse
      ? `cotação indisponível · usando a última: ${localRate(inUse)}`
      : 'cotação indisponível';
  }
  const quotedAt = new Date(quote.quotedAt);
  const when = `${formatDate(quotedAt, now)}, ${time.format(quotedAt)}`;
  const margin = setting.markupPercent === '0' ? '' : ` · com margem: ${localRate(inUse)}`;
  return `${localRate(quote.rate)} (${when})${margin}`;
}
