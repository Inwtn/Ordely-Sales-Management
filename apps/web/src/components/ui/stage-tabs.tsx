'use client';

import type { ReactNode } from 'react';

export interface StageTab<T extends string> {
  value: T;
  label: string;
  /** Quantos há na aba, quando ajuda a escolher (filtros de situação). */
  count?: number;
}

/**
 * As abas do app (etapas, categorias, situação, visões de uma tela): o nome, a contagem quando
 * há, e o traço violeta na escolhida. O total da aba escolhida fica na linha de baixo, em
 * `TabTotal`. `inline` tira o filete e a margem do celular, para caber num cabeçalho.
 */
export function StageTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  inline = false,
  className = '',
}: {
  label: string;
  tabs: StageTab<T>[];
  value: T;
  onChange: (value: T) => void;
  inline?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] ${
        inline
          ? ''
          : '-mx-4 max-w-[calc(100%+2rem)] border-b border-border-strong px-4 md:mx-0 md:max-w-full md:px-0'
      } ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={`-mb-px flex h-11 shrink-0 items-center gap-2 rounded-t-md border-b-[3px] px-3 text-[14px] font-semibold -outline-offset-2 ${
              active
                ? 'border-accent text-text'
                : 'border-transparent text-text-muted hover:bg-surface-subtle hover:text-text'
            }`}
          >
            <span
              aria-hidden
              className={`h-2 w-3 [clip-path:polygon(28%_0,100%_0,72%_100%,0_100%)] ${
                active ? 'bg-accent' : 'bg-border-strong'
              }`}
            />
            {tab.label}
            {tab.count === undefined ? null : (
              <span className="font-mono text-xs font-normal text-text-muted">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** O total da aba escolhida: o valor em destaque e o que ele quer dizer. */
export function TabTotal({ value, children }: { value?: ReactNode; children: ReactNode }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-3 pb-1 text-[13px] text-text-muted">
      {value ? <strong className="font-display text-[18px] text-text">{value}</strong> : null}
      {children}
    </p>
  );
}
