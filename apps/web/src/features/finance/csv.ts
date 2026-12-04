import type { FinanceDto } from '@ordely/contracts';
import { csvAmount, toCsv } from '@/lib/csv';
import { ENTRY_LABELS, entryDetail } from './labels';

const brazilian = (date: string) => date.split('-').reverse().join('/');

export function movementsCsv(finance: FinanceDto, baseCurrency: string): string {
  return toCsv([
    [
      'Data',
      'Tipo',
      'Descrição',
      'Detalhe',
      `Valor (${baseCurrency})`,
      'Valor na moeda da compra',
      'Moeda',
      'Código da transação',
    ],
    ...finance.entries.map((entry) => [
      brazilian(entry.date),
      ENTRY_LABELS[entry.kind],
      entry.title,
      entryDetail(entry),
      csvAmount(entry.amountMinor, baseCurrency),
      entry.foreign ? csvAmount(entry.foreign.amountMinor, entry.foreign.currency) : '',
      entry.foreign?.currency ?? '',
      entry.transactionId ?? '',
    ]),
  ]);
}

export function receivablesCsv(finance: FinanceDto, baseCurrency: string): string {
  return toCsv([
    ['Cliente', 'Pedidos', `A receber (${baseCurrency})`],
    ...finance.receivables.map((row) => [
      row.customerName,
      row.orders,
      csvAmount(row.balanceMinor, baseCurrency),
    ]),
  ]);
}
