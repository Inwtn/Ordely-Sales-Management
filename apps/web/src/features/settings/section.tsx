import type { ReactNode } from 'react';
import { Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { SectionSkeleton } from '@/components/ui/loading';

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
    <Panel title={title} count={count} className="mb-4">
      {children}
    </Panel>
  );
}

/** Estados de carregamento e erro de uma lista. */
export function QueryState({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  return error ? (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3">
      <p role="alert" className="text-danger">
        {error.message}
      </p>
      <Button onClick={onRetry}>Tentar novamente</Button>
    </div>
  ) : (
    <SectionSkeleton />
  );
}
