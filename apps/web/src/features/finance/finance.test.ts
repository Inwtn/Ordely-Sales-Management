import type { FinanceDto, FinanceEntryDto } from '@ordely/contracts';
import { describe, expect, it } from 'vitest';
import { movementsCsv, receivablesCsv } from './csv';
import { FILTERS, entryDetail } from './labels';

const entry = (changes: Partial<FinanceEntryDto>): FinanceEntryDto => ({
  id: '1',
  kind: 'payment',
  date: '2026-11-10',
  amountMinor: '5000',
  title: 'João',
  orderId: 'a',
  orderNumber: 3,
  cancelledOrder: false,
  method: 'pix',
  transactionId: null,
  cycleId: null,
  cycleName: null,
  quantity: null,
  foreign: null,
  ...changes,
});

const purchase = entry({
  kind: 'purchase',
  title: '=Fone',
  amountMinor: '-27500',
  orderId: null,
  orderNumber: null,
  method: null,
  quantity: 5,
  foreign: { amountMinor: '5000', currency: 'USD' },
});

describe('finance', () => {
  it('describes each movement by what identifies it', () => {
    expect(entryDetail(entry({}))).toBe('Pedido #3 · Pix');
    expect(entryDetail(entry({ cancelledOrder: true }))).toBe('Pedido #3 · Pix · cancelado');
    expect(entryDetail(purchase)).toBe('5 un. · compra avulsa');
    expect(entryDetail(entry({ kind: 'expense', cycleName: null }))).toBe('despesa geral');
  });

  it('separates money coming in from money going out', () => {
    const entries = [entry({}), entry({ kind: 'refund' }), purchase];
    expect(entries.filter(FILTERS.in)).toHaveLength(2);
    expect(entries.filter(FILTERS.out)).toEqual([purchase]);
  });

  it('exports negative values as numbers and typed names never as formulas', () => {
    const csv = movementsCsv({ entries: [purchase] } as FinanceDto, 'BRL');
    expect(csv.split('\r\n')[1]).toBe(
      `10/11/2026;Compra;'=Fone;5 un. · compra avulsa;-275,00;50,00;USD;`,
    );
  });

  it('exports the transaction code to trace each payment', () => {
    const paid = entry({ transactionId: 'E18236120202612041500s0123456789' });
    const csv = movementsCsv({ entries: [paid] } as FinanceDto, 'BRL');
    const row = csv.split('\r\n')[1]!;
    expect(row.endsWith(';E18236120202612041500s0123456789')).toBe(true);
  });

  it('exports who owes', () => {
    const receivables = [{ customerId: 'a', customerName: 'Maria', orders: 2, balanceMinor: '5' }];
    const csv = receivablesCsv({ receivables } as FinanceDto, 'BRL');
    expect(csv.split('\r\n')[1]).toBe('Maria;2;0,05');
  });
});
