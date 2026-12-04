import type { RecordKind } from '@ordely/contracts';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O id de antes dos números, que os links antigos ainda trazem. */
export const isRecordId = (value: string) => ID.test(value);

/** Um número de ficha: de 1 a 10 algarismos, sem zero à esquerda. */
export const isRecordNumber = (value: string) => /^[1-9]\d{0,9}$/.test(value);

const LISTS: Record<RecordKind, { base: string; label: string }> = {
  order: { base: '/pedidos', label: 'Pedidos' },
  customer: { base: '/clientes', label: 'Clientes' },
  product: { base: '/produtos', label: 'Produtos' },
  cycle: { base: '/compras', label: 'Compras' },
};

export const recordList = (kind: RecordKind) => ({
  href: LISTS[kind].base,
  label: LISTS[kind].label,
});

/** O endereço da ficha: /pedidos/41, /clientes/7, /produtos/12, /compras/3. */
export const recordPath = (kind: RecordKind, number: number, suffix = '') =>
  `${LISTS[kind].base}/${number}${suffix}`;
