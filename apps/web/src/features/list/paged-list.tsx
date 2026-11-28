'use client';

import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ListSkeleton } from '@/components/ui/record-list';
import { QueryState } from '@/features/settings/section';

interface Page<Item> {
  items: Item[];
  total: number;
}

export function usePagedList<Item>(
  queryKey: readonly unknown[],
  fetchPage: (offset: number) => Promise<Page<Item>>,
) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
      return last.items.length > 0 && loaded < last.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
  });
  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items),
    total: query.data?.pages[0]?.total ?? 0,
  };
}

/** Carregamento, erro, vazio e "carregar mais" de uma lista. */
export function PagedList<Item>({
  list,
  empty,
  children,
}: {
  list: ReturnType<typeof usePagedList<Item>>;
  empty: ReactNode;
  children: (items: Item[]) => ReactNode;
}) {
  if (!list.items) {
    return list.error ? (
      <QueryState error={list.error} onRetry={() => list.refetch()} />
    ) : (
      <ListSkeleton />
    );
  }
  if (list.items.length === 0) return <EmptyState>{empty}</EmptyState>;
  return (
    <>
      {children(list.items)}
      <div className="flex flex-wrap items-center justify-between gap-2 py-2">
        <p className="text-xs text-text-muted">
          Mostrando {list.items.length} de {list.total}
        </p>
        {list.hasNextPage ? (
          <Button disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {list.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
          </Button>
        ) : null}
      </div>
    </>
  );
}
