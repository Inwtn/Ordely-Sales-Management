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
      className="-mx-4 flex gap-1 overflow-x-auto px-4 py-0.5 md:mx-0 md:px-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`flex h-11 shrink-0 items-center gap-2 rounded-sm px-3 text-[13px] font-medium md:h-8 ${
              active
                ? 'bg-ink text-white dark:bg-surface-subtle'
                : 'bg-surface text-text-muted ring-1 ring-border hover:text-text'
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
