import type { ReactNode } from 'react';

export interface Column<Row> {
  header: string;
  cell: (row: Row) => ReactNode;
  /** Números ficam à direita, em fonte tabular. */
  numeric?: boolean;
}

/** Tabela no desktop e lista de duas linhas no celular; a linha inteira abre o registro. */
export function RecordList<Row extends { id: string }>({
  label,
  rows,
  columns,
  summary,
  onOpen,
}: {
  label: string;
  rows: Row[];
  /** A primeira coluna é o nome, e é o botão que abre a linha pelo teclado. */
  columns: Column<Row>[];
  summary: (row: Row) => { title: ReactNode; value?: ReactNode; meta: ReactNode };
  onOpen: (row: Row) => void;
}) {
  return (
    <div className="-mx-4 border-y border-border bg-surface md:mx-0 md:rounded-md md:border">
      <ul aria-label={label} className="divide-y divide-border md:hidden">
        {rows.map((row) => {
          const { title, value, meta } = summary(row);
          return (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => onOpen(row)}
                className="flex min-h-14 w-full flex-col justify-center gap-0.5 px-4 py-2 text-left active:bg-surface-subtle"
              >
                <span className="flex w-full items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[15px] font-semibold">{title}</span>
                  {value ? <span className="shrink-0 font-mono text-[13px]">{value}</span> : null}
                </span>
                <span className="w-full truncate text-xs text-text-muted">{meta}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <table className="hidden w-full table-fixed text-left md:table">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr className="border-b border-border text-xs text-text-muted">
            {columns.map((column, index) => (
              <th
                key={column.header}
                scope="col"
                className={`px-3 py-2 font-medium ${column.numeric ? 'text-right' : ''} ${
                  index === 0 ? (columns.length > 5 ? 'w-1/5' : 'w-1/3') : ''
                }`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={() => onOpen(row)}
              className="cursor-pointer hover:bg-surface-subtle"
            >
              {columns.map((column, index) => (
                <td
                  key={column.header}
                  className={`h-10 px-3 text-[13px] ${
                    column.numeric ? 'whitespace-nowrap text-right font-mono' : 'truncate'
                  }`}
                >
                  {index === 0 ? (
                    <button type="button" className="max-w-full truncate text-left font-semibold">
                      {column.cell(row)}
                    </button>
                  ) : (
                    column.cell(row)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Esqueleto no formato da lista; só aparece se a resposta demorar mais de 300 ms. */
export function ListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando"
      className="skeleton -mx-4 divide-y divide-border border-y border-border bg-surface md:mx-0 md:rounded-md md:border"
    >
      {[60, 45, 70, 50, 65].map((width) => (
        <div key={width} className="flex h-14 flex-col justify-center gap-2 px-4 md:h-10 md:px-3">
          <span className="h-3 rounded-sm bg-surface-subtle" style={{ width: `${width}%` }} />
          <span className="h-2 w-1/4 rounded-sm bg-surface-subtle md:hidden" />
        </div>
      ))}
    </div>
  );
}
