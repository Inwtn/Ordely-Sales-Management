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
      className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-sm px-3 text-[13px] md:h-8 ${
              active
                ? 'bg-accent-subtle font-medium text-accent'
                : 'text-text-muted hover:bg-surface-subtle'
            }`}
          >
            {option.label}
            <span className="font-normal">{option.count}</span>
          </button>
        );
      })}
    </div>
  );
}
