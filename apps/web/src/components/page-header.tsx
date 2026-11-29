import type { ReactNode } from 'react';
import { BrandMark } from './brand';
import { type Back, BackButton } from './ui/back-button';

/** No celular, a marca ocupa o lugar do botão de voltar nas telas de primeiro nível. */
function Lead({ back }: { back: Back | undefined }) {
  if (back) return <BackButton {...back} />;
  return (
    <span className="ink-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-full md:hidden">
      <BrandMark size={22} />
    </span>
  );
}

/** Topo das telas: voltar, título, uma linha de contexto e as ações. */
export function PageHeader({
  title,
  back,
  description,
  actions,
}: {
  title: string;
  back?: Back;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-3 pt-2 md:mb-4 md:pt-1">
      <Lead back={back} />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[20px] font-bold leading-7 tracking-tight md:text-[24px] md:leading-8">
          {title}
        </h1>
        {description ? <p className="truncate text-[13px] text-text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export interface Stat {
  label: string;
  value: ReactNode;
}

/**
 * Cabeçalho das telas de um registro (pedido, lista, sobras): o número que importa agora,
 * até três apoios e as ações, num bloco escuro.
 */
export function Summary({
  title,
  back,
  description,
  aside,
  figure,
  caption,
  stats = [],
  children,
}: {
  title: string;
  back?: Back;
  description?: ReactNode;
  aside?: ReactNode;
  figure?: ReactNode;
  caption?: ReactNode;
  stats?: Stat[];
  children?: ReactNode;
}) {
  return (
    <>
      <PageHeader
        title={title}
        {...(back ? { back } : {})}
        description={description}
        actions={aside}
      />
      {figure !== undefined || stats.length > 0 ? (
        <div className="ink-surface mb-2 rounded-md px-4 py-2.5 md:mb-4 md:px-6 md:py-5">
          <div className="flex flex-col gap-1.5 md:gap-3 xl:flex-row xl:items-end xl:justify-between xl:gap-6">
            {figure !== undefined ? (
              <p className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-mono text-[30px] font-bold leading-9 tracking-tighter text-accent-text md:text-[48px] md:leading-[52px]">
                  {figure}
                </span>
                <span className="text-[13px] text-text-muted">{caption}</span>
              </p>
            ) : null}
            {stats.length > 0 ? (
              <dl className="grid auto-cols-fr grid-flow-col divide-x divide-border border-t border-border pt-1.5 md:pt-3 xl:min-w-[460px] xl:border-0 xl:pt-0">
                {stats.map((stat) => (
                  <div key={stat.label} className="px-3 first:pl-0">
                    <dt className="text-[12px] text-text-muted">{stat.label}</dt>
                    <dd className="font-mono text-[13px] tracking-tight md:text-[17px]">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
          {children}
        </div>
      ) : null}
    </>
  );
}

/** Bloco com título, a unidade de composição das telas. */
export function Panel({
  title,
  label,
  count,
  action,
  flush = false,
  className = '',
  children,
}: {
  title: string;
  /** Nome da região, quando difere do título. */
  label?: string;
  count?: number | undefined;
  action?: ReactNode;
  /** Sem espaçamento interno, para listas que vão de borda a borda. */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label ?? title} className={`card min-w-0 overflow-hidden ${className}`}>
      <header className="flex min-h-14 items-center justify-between gap-3 px-4 pt-2 md:px-5">
        <h2 className="text-[15px] font-semibold">
          {title}
          {count === undefined ? null : (
            <span className="ml-2 font-mono text-[13px] font-normal text-text-muted">{count}</span>
          )}
        </h2>
        {action}
      </header>
      <div className={flush ? '' : 'px-4 pb-4 md:px-5'}>{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-border-strong px-6 py-12 text-center text-text-muted">
      {children}
    </div>
  );
}
