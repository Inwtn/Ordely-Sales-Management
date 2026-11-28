import type { ReactNode } from 'react';
import { BrandMark } from './brand';

export interface Stat {
  label: string;
  value: ReactNode;
}

/**
 * Cabeçalho escuro de cada tela: o título, o número que importa agora e até três apoios.
 * Compacto no celular para a lista começar cedo.
 */
export function Summary({
  title,
  aside,
  figure,
  caption,
  stats = [],
  children,
}: {
  title: string;
  aside?: ReactNode;
  figure?: ReactNode;
  caption?: ReactNode;
  stats?: Stat[];
  children?: ReactNode;
}) {
  return (
    <header className="ink-surface -mx-4 mb-3 px-4 py-3 md:mx-0 md:rounded-md md:px-6 md:py-5">
      <div className="flex min-h-7 items-center gap-2.5">
        <span className="md:hidden">
          <BrandMark />
        </span>
        <h1 className="min-w-0 flex-1 truncate text-[16px] font-bold md:text-[20px]">{title}</h1>
        {aside ? <div className="shrink-0 text-xs text-text-muted">{aside}</div> : null}
      </div>
      {figure !== undefined || stats.length > 0 ? (
        <div className="mt-1 flex flex-col gap-2 md:mt-3 xl:flex-row xl:items-end xl:justify-between xl:gap-6">
          {figure !== undefined ? (
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-mono text-[34px] font-semibold leading-10 tracking-tighter text-accent-text md:text-[52px] md:leading-[56px]">
                {figure}
              </span>
              <span className="text-[13px] text-text-muted">{caption}</span>
            </p>
          ) : null}
          {stats.length > 0 ? (
            <dl className="grid auto-cols-fr grid-flow-col divide-x divide-border border-t border-border pt-2 xl:min-w-[460px] xl:border-0 xl:pt-0">
              {stats.map((stat) => (
                <div key={stat.label} className="px-2 first:pl-0 md:px-3">
                  <dt className="text-[11px] text-text-muted">{stat.label}</dt>
                  <dd className="font-mono text-[12px] tracking-tight md:text-[16px]">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      ) : null}
      {children}
    </header>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-border-strong px-6 py-10 text-center text-text-muted">
      {children}
    </div>
  );
}
