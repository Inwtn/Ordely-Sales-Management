'use client';

import { type CurrencyCode, money } from '@ordely/domain';
import { formatAmount } from '@/lib/format';
import { controlClass } from './field';

const SYMBOLS: Record<CurrencyCode, string> = {
  BRL: 'R$',
  USD: 'US$',
  EUR: '€',
  ARS: 'AR$',
  PYG: '₲',
};

const MAX_DIGITS = 12;

/** Entrada estilo caixa registradora: os dígitos entram pela direita. */
export function MoneyInput({
  value,
  currency,
  onChange,
  label,
}: {
  value: bigint;
  currency: CurrencyCode;
  onChange: (value: bigint) => void;
  label: string;
}) {
  return (
    <span className="relative flex items-center">
      <span aria-hidden className="pointer-events-none absolute left-3 text-xs text-text-muted">
        {SYMBOLS[currency]}
      </span>
      <input
        aria-label={`${label} em ${currency}`}
        inputMode="numeric"
        autoComplete="off"
        name={label}
        className={`${controlClass} pl-10 text-right`}
        value={formatAmount(money(value, currency))}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, '').slice(0, MAX_DIGITS);
          onChange(BigInt(digits || '0'));
        }}
      />
    </span>
  );
}
