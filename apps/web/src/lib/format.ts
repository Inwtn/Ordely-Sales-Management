import { type Money, currencyExponent } from '@ordely/domain';

const TIME_ZONE = 'America/Sao_Paulo';

function toDecimalString({ amountMinor, currency }: Money): `${number}` {
  const exponent = currencyExponent(currency);
  const negative = amountMinor < 0n;
  const digits = (negative ? -amountMinor : amountMinor).toString().padStart(exponent + 1, '0');
  const whole = digits.slice(0, digits.length - exponent);
  const fraction = exponent > 0 ? `.${digits.slice(-exponent)}` : '';
  return `${negative ? '-' : ''}${whole}${fraction}` as `${number}`;
}

export function formatMoney(value: Money): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: value.currency }).format(
    toDecimalString(value),
  );
}

/** Valor sem símbolo, para campos de entrada que mostram a moeda como prefixo. */
export function formatAmount(value: Money): string {
  const exponent = currencyExponent(value.currency);
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(toDecimalString(value));
}

const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });
const shortDate = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
});

const DAY_MS = 86_400_000;

/** Datas relativas até 7 dias, absolutas depois (DESIGN.md §8). */
export function formatDate(date: Date, now: Date): string {
  const days = Math.round(
    (Date.parse(dayKey.format(now)) - Date.parse(dayKey.format(date))) / DAY_MS,
  );
  if (days === 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days > 1 && days <= 7) return `há ${days} dias`;
  return shortDate.format(date);
}

export function formatShortDate(date: Date): string {
  return shortDate.format(date);
}

const DIACRITICS = /\p{Diacritic}/gu;

export function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(DIACRITICS, '').toLowerCase().trim();
}

/** Números brasileiros no formato local; os demais como foram gravados. */
export function formatPhone(phone: string): string {
  const match = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(phone);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : phone;
}
