'use client';

import { Minus, Plus } from 'lucide-react';

const stepClass =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text hover:bg-surface-subtle disabled:opacity-30 md:h-8 md:w-8';

export function QuantityStepper({
  value,
  onChange,
  label,
  min = 1,
  max = 999,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
}) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  return (
    <div className="inline-flex shrink-0 items-center rounded-full border border-border-strong bg-surface p-px md:p-[3px]">
      <button
        type="button"
        aria-label={`Diminuir ${label}`}
        className={stepClass}
        disabled={value <= min}
        onClick={() => onChange(clamp(value - 1))}
      >
        <Minus size={16} aria-hidden />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        name={label}
        className="h-9 w-12 rounded-sm bg-transparent text-center font-mono text-[16px] md:h-8 md:w-11 md:text-[14px]"
        value={value}
        onFocus={(event) => event.target.select()}
        onChange={(event) => onChange(clamp(Number(event.target.value.replace(/\D/g, '')) || min))}
      />
      <button
        type="button"
        aria-label={`Aumentar ${label}`}
        className={stepClass}
        disabled={value >= max}
        onClick={() => onChange(clamp(value + 1))}
      >
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}
