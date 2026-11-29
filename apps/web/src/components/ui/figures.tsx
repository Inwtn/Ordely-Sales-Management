import type { ReactNode } from 'react';

export interface Figure {
  label: string;
  value: ReactNode;
  /** O número que mais importa na tela. */
  strong?: boolean;
}

/** Números no topo de uma lista, sem caixas: um filete separa um do outro. */
export function Figures({ figures }: { figures: Figure[] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-y-3 border-y border-border py-3 lg:flex">
      {figures.map((figure) => (
        <div
          key={figure.label}
          className="min-w-0 border-border px-4 odd:pl-0 even:border-l lg:border-l lg:px-8 lg:first:border-l-0 lg:first:pl-0 lg:odd:pl-8 lg:first:pl-0!"
        >
          <dt className="truncate text-[12px] text-text-muted">{figure.label}</dt>
          <dd
            className={`truncate font-mono text-[20px] tracking-tight md:text-[28px] md:leading-9 ${
              figure.strong ? 'font-bold text-accent-text' : 'font-medium'
            }`}
          >
            {figure.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
