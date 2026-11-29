'use client';

import { RadioGroup } from 'radix-ui';

/** Poucas opções à vista, escolhidas com um toque. */
export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  stacked = false,
}: {
  label: string;
  value: T | null;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  /** Uma por linha, para frases. */
  stacked?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span aria-hidden className="text-[13px] font-medium text-text">
        {label}
      </span>
      <RadioGroup.Root
        aria-label={label}
        value={value ?? ''}
        onValueChange={(next) => onChange(next as T)}
        className={`flex gap-2 ${stacked ? 'flex-col' : 'flex-wrap'}`}
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            className={`min-h-11 border border-border-strong bg-surface px-4 text-[14px] font-medium hover:bg-surface-subtle data-[state=checked]:border-accent data-[state=checked]:bg-accent-subtle data-[state=checked]:text-text md:min-h-9 md:text-[13px] ${
              stacked ? 'rounded-sm py-2 text-left' : 'rounded-full'
            }`}
          >
            {option.label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}
