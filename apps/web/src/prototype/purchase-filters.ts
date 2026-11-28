import type { PurchaseRow } from './selectors';

export const filters = {
  missing: {
    label: 'Falta comprar',
    match: (row: PurchaseRow) => row.missing > 0 && row.state !== 'unavailable',
  },
  partial: { label: 'Parcial', match: (row: PurchaseRow) => row.state === 'partially_bought' },
  bought: { label: 'Comprado', match: (row: PurchaseRow) => row.state === 'bought' },
  unavailable: { label: 'Indisponível', match: (row: PurchaseRow) => row.state === 'unavailable' },
  all: { label: 'Todos', match: () => true },
} as const;

export type Filter = keyof typeof filters;
export const filterKeys = Object.keys(filters) as Filter[];

export const isFilter = (value: string | null): value is Filter =>
  value !== null && value in filters;
