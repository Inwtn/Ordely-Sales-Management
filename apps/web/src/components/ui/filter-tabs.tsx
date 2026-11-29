'use client';

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  count: number;
}

export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-4 flex max-w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 py-0.5 md:mx-0 md:max-w-full md:px-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-medium md:h-9 md:px-3.5 ${
              active
                ? 'border-ink bg-ink text-white dark:border-border-strong dark:bg-surface-subtle'
                : 'border-border bg-surface text-text-muted hover:text-text'
            }`}
          >
            {option.label}
            <span className="font-mono text-xs">{option.count}</span>
          </button>
        );
      })}
    </div>
  );
}
