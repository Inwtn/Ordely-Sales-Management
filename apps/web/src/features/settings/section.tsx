import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="mb-4 min-w-0">
      <h2 className="flex items-center justify-between py-1.5 text-xs font-bold text-text-muted md:px-1">
        {title}
        {count === undefined ? null : <span className="font-mono font-normal">{count}</span>}
      </h2>
      <div className="-mx-4 border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
        {children}
      </div>
    </section>
  );
}

/** Estados de carregamento e erro de uma lista. */
export function QueryState({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  return error ? (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 md:px-3">
      <p role="alert" className="text-danger">
        {error.message}
      </p>
      <Button onClick={onRetry}>Tentar novamente</Button>
    </div>
  ) : (
    <p role="status" className="px-4 py-3 text-text-muted md:px-3">
      Carregando…
    </p>
  );
}
