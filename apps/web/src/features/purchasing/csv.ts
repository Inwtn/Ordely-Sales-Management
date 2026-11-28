import type { CycleDto, CycleRowDto } from '@ordely/contracts';
import { currencyExponent, isCurrencyCode } from '@ordely/domain';
import { STATE_LABELS, byCategory, waitingFor } from './list-logic';

/** Número no padrão das planilhas em português, sem separador de milhar. */
function decimal(minor: string, currency: string): string {
  const exponent = isCurrencyCode(currency) ? currencyExponent(currency) : 2;
  if (exponent === 0) return minor;
  const digits = minor.padStart(exponent + 1, '0');
  return `${digits.slice(0, -exponent)},${digits.slice(-exponent)}`;
}

/** Uma planilha não pode ler como fórmula um nome que alguém digitou. */
function cell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[";\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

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
  // O marcador no início faz o Excel reconhecer os acentos.
  return `﻿${[header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}`;
}
