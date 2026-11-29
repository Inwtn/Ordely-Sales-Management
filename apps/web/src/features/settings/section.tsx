import type { ReactNode } from 'react';
import { Panel } from '@/components/page-header';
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
    <Panel title={title} count={count} flush className="mb-4">
      {children}
    </Panel>
  );
}

/** Estados de carregamento e erro de uma lista. */
export function QueryState({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  return error ? (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 md:px-5">
      <p role="alert" className="text-danger">
        {error.message}
      </p>
      <Button onClick={onRetry}>Tentar novamente</Button>
    </div>
  ) : (
    <p role="status" className="px-4 py-3 text-text-muted md:px-5">
      Carregando…
    </p>
  );
}
