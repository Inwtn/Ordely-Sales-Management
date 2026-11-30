import type { CycleDto, CycleRowDto } from '@ordely/contracts';
import { csvAmount as decimal, toCsv } from '@/lib/csv';
import { STATE_LABELS, byCategory, waitingFor } from './list-logic';

export function cycleCsv(cycle: CycleDto, baseCurrency: string): string {
  const header = [
    'Categoria',
    'Produto',
    'SKU',
    'Necessário',
    'Comprado',
    'Falta',
    'Situação',
    'Custo estimado unitário',
    'Moeda',
    `Falta gastar (${baseCurrency})`,
    `Gasto (${baseCurrency})`,
    'Quem espera',
  ];
  const line = (category: string, row: CycleRowDto) => [
    category,
    row.name,
    row.sku,
    row.needed,
    row.bought,
    row.missing,
    STATE_LABELS[row.state],
    row.estimatedUnitCost
      ? decimal(row.estimatedUnitCost.amountMinor, row.estimatedUnitCost.currency)
      : '',
    row.estimatedUnitCost?.currency ?? '',
    row.remainingEstimateMinor === null ? '' : decimal(row.remainingEstimateMinor, baseCurrency),
    decimal(row.spentMinor, baseCurrency),
    waitingFor(row),
  ];
  const rows = byCategory(cycle.rows).flatMap(([category, group]) =>
    group.map((row) => line(category, row)),
  );
  return toCsv([header, ...rows]);
}
