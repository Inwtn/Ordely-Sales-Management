import { searchKey } from '@ordely/domain';
import { Prisma } from '../generated/prisma/client.js';
import type { TenantPrisma } from './tenant-prisma.js';

export const sql = Prisma.sql;
export type Sql = Prisma.Sql;

/** Semelhança mínima (pg_trgm) para aceitar um termo com erro de digitação. */
const MINIMUM_SIMILARITY = 0.4;

export interface NameSearch {
  readonly table: 'customers' | 'products';
  readonly organizationId: string;
  readonly term: string;
  readonly filters: readonly Sql[];
  /** Outra forma de encontrar o registro (SKU, telefone). */
  readonly alsoMatch?: Sql | undefined;
  /** Registros que vêm antes dos demais. */
  readonly first?: Sql | undefined;
  readonly limit: number;
  readonly offset: number;
}

/**
 * Busca por nome sem acentos, sem depender dos espaços e tolerante a um erro de digitação.
 * É SQL cru: a organização entra aqui, porque o cliente com escopo não filtra este caminho.
 */
export async function searchByName(
  prisma: Pick<TenantPrisma, '$queryRaw'>,
  { table, organizationId, term, filters, alsoMatch, first, limit, offset }: NameSearch,
): Promise<{ ids: string[]; total: number }> {
  const key = searchKey(term);
  const matches = [
    ...(key
      ? [
          // `searchKey` só deixa letras, números e espaços: não há curingas a escapar.
          sql`search_name LIKE ${`%${key}%`}`,
          sql`replace(search_name, ' ', '') LIKE ${`%${key.replaceAll(' ', '')}%`}`,
          sql`word_similarity(${key}, search_name) >= ${MINIMUM_SIMILARITY}`,
        ]
      : []),
    ...(alsoMatch ? [alsoMatch] : []),
  ];
  if (matches.length === 0) return { ids: [], total: 0 };

  const where = Prisma.join(
    [
      sql`organization_id = ${organizationId}::uuid`,
      ...filters,
      sql`(${Prisma.join(matches, ' OR ')})`,
    ],
    ' AND ',
  );
  const rows = await prisma.$queryRaw<{ id: string; total: number }[]>`
    SELECT id, (count(*) OVER ())::int AS total
    FROM ${Prisma.raw(table)}
    WHERE ${where}
    ORDER BY
      ${first ? sql`${first} DESC,` : Prisma.empty}
      starts_with(search_name, ${key}) DESC,
      word_similarity(${key}, search_name) DESC,
      search_name,
      id
    LIMIT ${limit} OFFSET ${offset}`;
  return { ids: rows.map((row) => row.id), total: rows[0]?.total ?? 0 };
}

/** Devolve os registros na ordem em que a busca os encontrou. */
export function inOrderOf<Row extends { id: string }>(ids: readonly string[], rows: Row[]): Row[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
