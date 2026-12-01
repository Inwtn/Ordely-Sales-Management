import type { CycleRowDto } from '@ordely/contracts';
import { describe, expect, it } from 'vitest';
import { type BatchDraft, batchRows, changeCurrency, checkBatch, newDraft } from './batch-logic';

const row = (name: string, extra: Partial<CycleRowDto> = {}): CycleRowDto => ({
  productId: name,
  name,
  sku: name,
  categoryName: null,
  photoVersion: null,
  needed: 3,
  missing: 3,
  bought: 0,
  state: 'not_bought',
  unavailable: false,
  notes: null,
  estimatedUnitCost: { amountMinor: '1000', currency: 'USD' },
  estimateFromList: false,
  remainingEstimateMinor: null,
  spentMinor: '0',
  demands: [],
  purchases: [],
  ...extra,
});

const rows = [
  row('Fone'),
  row('Capa'),
  row('Cabo', { estimatedUnitCost: { amountMinor: '2500', currency: 'BRL' } }),
];
const draft = newDraft(rows, 'BRL', { USD: '5.5' }, 'chave-de-teste');
const typed = (entries: BatchDraft['entries']): BatchDraft => ({
  ...draft,
  entries: { ...draft.entries, ...entries },
});

describe('batch purchase', () => {
  it('lists only what is still missing', () => {
    const list = batchRows([
      row('Fone'),
      row('Pronto', { missing: 0 }),
      row('Em falta', { unavailable: true }),
    ]);
    expect(list.map((item) => item.name)).toEqual(['Fone']);
  });

  it('starts in the currency of most estimates, keeping the others in their own', () => {
    expect(draft).toMatchObject({ currency: 'USD', rate: '5,5' });
    expect(draft.entries).toEqual({
      Cabo: { quantity: '', own: { currency: 'BRL', rate: '' } },
    });
  });

  it('ignores rows without a quantity and fills the cost with the estimate', () => {
    const checked = checkBatch(
      rows,
      typed({ Fone: { quantity: '2' }, Capa: { quantity: '', cost: '999' } }),
      'BRL',
    );
    expect(checked.purchases).toEqual([
      {
        productId: 'Fone',
        quantity: 2,
        unitCost: { amountMinor: '1000', currency: 'USD' },
        exchangeRate: '5.5',
      },
    ]);
    // 2 × US$ 10,00 × 5,5
    expect(checked).toMatchObject({ units: 2, totalMinor: 11000n, problems: {} });
  });

  it('adds up different currencies in the base one', () => {
    const own = draft.entries['Cabo']!.own!;
    const checked = checkBatch(
      rows,
      typed({ Fone: { quantity: '1', cost: '2000' }, Cabo: { quantity: '2', own } }),
      'BRL',
    );
    expect(checked.totalMinor).toBe(16000n);
  });

  it('asks for the cost and the rate of the filled rows', () => {
    const without = { ...typed({ Fone: { quantity: '1' } }), rate: '' };
    expect(checkBatch(rows, without, 'BRL').problems).toEqual({
      Fone: 'Informe a taxa de câmbio.',
    });
    const unknown = [row('Novo', { estimatedUnitCost: null })];
    expect(checkBatch(unknown, typed({ Novo: { quantity: '1' } }), 'BRL').problems).toEqual({
      Novo: 'Informe o custo de cada unidade.',
    });
  });

  it('drops costs typed in the previous currency', () => {
    const own = draft.entries['Cabo']!.own!;
    const changed = changeCurrency(
      typed({ Fone: { quantity: '2', cost: '1200' }, Cabo: { quantity: '1', cost: '90', own } }),
      'BRL',
      {},
    );
    expect(changed.entries).toEqual({
      Fone: { quantity: '2' },
      Cabo: { quantity: '1', cost: '90', own },
    });
  });
});
