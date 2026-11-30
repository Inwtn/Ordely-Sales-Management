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
      className="-mx-4 flex max-w-[calc(100%+2rem)] gap-5 overflow-x-auto [scrollbar-width:none] border-b border-border px-4 md:mx-0 md:max-w-full md:px-0"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            // O contorno de foco fica por dentro: a faixa rola e cortaria o de fora.
            className={`flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-0.5 text-[13px] -outline-offset-2 md:h-10 ${
              active
                ? 'border-accent font-semibold text-text'
                : 'border-transparent text-text-muted hover:text-text'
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
