import type { ReactNode } from 'react';

export interface KeyFigure {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}

/**
 * Os números de uma ficha, numa linha entre dois filetes. O primeiro é o que mais importa.
 */
export function KeyFigures({ figures }: { figures: KeyFigure[] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-y-3 border-y border-border py-3 lg:flex">
      {figures.map((figure) => (
        <div
          key={figure.label}
          className="min-w-0 border-border px-4 odd:pl-0 even:border-l lg:border-l lg:px-6 lg:odd:pl-6 lg:first:border-l-0 lg:first:pl-0!"
        >
          <dt className="truncate text-[12px] text-text-muted">{figure.label}</dt>
          <dd className="truncate font-mono text-[18px] font-medium tracking-tight first-of-type:font-medium md:text-[22px] md:leading-8 [div:first-child>&]:font-bold [div:first-child>&]:text-accent-text md:[div:first-child>&]:text-[28px]">
            {figure.value}
          </dd>
          {figure.note ? (
            // No celular a nota quebra de linha: cortada, ela perde a conta que explica o número.
            <dd className="text-[12px] text-text-muted lg:truncate">{figure.note}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

/** Rótulo e valor, um por linha: os dados de um cadastro. */
export function Facts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-border text-[13px]">
      {facts.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2">
          <dt className="shrink-0 text-text-muted">{label}</dt>
          <dd className="min-w-0 break-words text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
