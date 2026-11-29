import type { ReactNode } from 'react';

export interface Figure {
  label: string;
  value: ReactNode;
  /** O número que mais importa na tela. */
  strong?: boolean;
}

/** Faixa de números no topo de uma lista. */
export function Figures({ figures }: { figures: Figure[] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
      {figures.map((figure) => (
        <div
          key={figure.label}
          className={`flex min-w-0 flex-col gap-1 rounded-md px-4 py-3 ${
            figure.strong ? 'ink-surface' : 'card'
          }`}
        >
          <dt className="truncate text-[12px] text-text-muted">{figure.label}</dt>
          <dd
            className={`truncate font-mono text-[20px] font-bold tracking-tight md:text-[24px] ${
              figure.strong ? 'text-accent-text' : ''
            }`}
          >
            {figure.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
