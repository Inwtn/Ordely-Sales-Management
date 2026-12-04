'use client';

import { type RecordKind, recordLookupSchema } from '@ordely/contracts';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { type ReactNode, useEffect } from 'react';
import { EmptyState } from '@/components/page-header';
import { PageSkeleton } from '@/components/ui/loading';
import { QueryState } from '@/features/settings/section';
import { ApiError, api } from '@/lib/api';
import { isRecordId, isRecordNumber, recordList } from './record-paths';

const API_PATHS: Record<RecordKind, string> = {
  order: 'orders',
  customer: 'customers',
  product: 'products',
  cycle: 'purchase-cycles',
};

/**
 * O endereço de uma ficha traz o número na loja (/pedidos/41); a API trabalha com o id. Aceita
 * também o id, dos links antigos: a ficha troca o endereço pelo número ao carregar.
 */
export function RecordAddress({
  kind,
  param,
  children,
}: {
  kind: RecordKind;
  param: string;
  children: (id: string) => ReactNode;
}) {
  const direct = isRecordId(param) ? param : null;
  const numbered = isRecordNumber(param);
  const lookup = useQuery({
    queryKey: ['lookup', kind, param],
    queryFn: () => api.get(`/lookup/${API_PATHS[kind]}/${param}`, recordLookupSchema),
    enabled: !direct && numbered,
    // O número de uma ficha nunca muda.
    staleTime: Number.POSITIVE_INFINITY,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });
  const id = direct ?? lookup.data?.id;
  if (id) return children(id);
  const missing =
    (!direct && !numbered) || (lookup.error instanceof ApiError && lookup.error.status === 404);
  if (missing) {
    const list = recordList(kind);
    return (
      <EmptyState>
        <p className="font-medium text-text">Não encontramos este endereço nesta loja.</p>
        <Link href={list.href} className="mt-2 inline-block font-medium text-accent-text">
          Ir para {list.label}
        </Link>
      </EmptyState>
    );
  }
  return lookup.error ? (
    <QueryState error={lookup.error} onRetry={() => lookup.refetch()} />
  ) : (
    <PageSkeleton />
  );
}

/** Depois de carregar a ficha, o endereço mostra o número, sem recarregar a página. */
export function useCanonicalAddress(path: string | null) {
  useEffect(() => {
    if (!path || window.location.pathname === path) return;
    window.history.replaceState(
      window.history.state,
      '',
      `${path}${window.location.search}${window.location.hash}`,
    );
  }, [path]);
}
