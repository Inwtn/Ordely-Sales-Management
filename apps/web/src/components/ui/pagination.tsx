'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useState } from 'react';
import { buttonClass } from './button';

export interface PageRange {
  /** Páginas começam em 1. */
  page: number;
  pageCount: number | undefined;
  from: number;
  to: number;
}

/** O trecho mostrado numa página; `total` indefinido quando o servidor não informa. */
export function pageRange(
  page: number,
  pageSize: number,
  shown: number,
  total?: number,
): PageRange {
  const from = shown === 0 ? 0 : (page - 1) * pageSize + 1;
  return {
    page,
    pageCount: total === undefined ? undefined : Math.max(1, Math.ceil(total / pageSize)),
    from,
    to: shown === 0 ? 0 : from + shown - 1,
  };
}

/**
 * A única navegação entre páginas: o trecho mostrado à esquerda e anterior, página e próxima à
 * direita. Some quando tudo cabe numa página.
 */
export function Pagination({
  label,
  range,
  total,
  hasNext,
  busy = false,
  onChange,
}: {
  /** O que se pagina, para os leitores de tela: "pedidos". */
  label: string;
  range: PageRange;
  total?: number | undefined;
  hasNext: boolean;
  busy?: boolean;
  onChange: (page: number) => void;
}) {
  const { page, pageCount, from, to } = range;
  if (page === 1 && !hasNext) return null;
  const step = buttonClass('secondary', 'sm', 'min-w-11 md:min-w-8');
  return (
    <nav
      aria-label={`Páginas de ${label}`}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
    >
      <p className="text-xs text-text-muted" aria-live="polite">
        <span className="font-mono">
          {from}–{to}
        </span>
        {total === undefined ? null : (
          <>
            {' '}
            de <span className="font-mono">{total}</span>
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={step}
          disabled={page === 1 || busy}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={16} aria-hidden />
          <span className="max-sm:sr-only">Anterior</span>
        </button>
        <span className="min-w-24 text-center text-[13px]" aria-current="page">
          Página <span className="font-mono font-semibold">{page}</span>
          {pageCount === undefined ? null : (
            <>
              {' '}
              de <span className="font-mono">{pageCount}</span>
            </>
          )}
        </span>
        <button
          type="button"
          className={step}
          disabled={!hasNext || busy}
          onClick={() => onChange(page + 1)}
        >
          <span className="max-sm:sr-only">Próxima</span>
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    </nav>
  );
}

/** A página atual de uma lista; volta à primeira quando o que se filtra muda. */
export function usePage(resetKey: string) {
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const page = state.key === resetKey ? state.page : 1;
  const setPage = useCallback(
    (next: number) => setState({ key: resetKey, page: next }),
    [resetKey],
  );
  return [page, setPage] as const;
}

/** Paginação de uma lista que já está inteira no navegador. */
export function useClientPages<Item>(items: Item[], pageSize: number, resetKey = '') {
  const [wanted, setPage] = usePage(resetKey);
  // Uma baixa ou alocação pode esvaziar a última página.
  const page = Math.min(wanted, Math.max(1, Math.ceil(items.length / pageSize)));
  const visible = items.slice((page - 1) * pageSize, page * pageSize);
  return {
    visible,
    pagination: {
      range: pageRange(page, pageSize, visible.length, items.length),
      total: items.length,
      hasNext: page * pageSize < items.length,
      onChange: setPage,
    },
  };
}
