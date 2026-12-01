import { type CycleRowDto, type PurchaseInput, MAX_BATCH_PURCHASES } from '@ordely/contracts';
import {
  type CurrencyCode,
  SUPPORTED_CURRENCIES,
  convert,
  isCurrencyCode,
  money,
  parseExchangeRate,
} from '@ordely/domain';
import { z } from 'zod';
import { LIST_FILTERS, byCategory } from './list-logic';
import { type Rates, purchaseInput } from './purchase-fields';

const currency = z.enum(SUPPORTED_CURRENCIES as [CurrencyCode, ...CurrencyCode[]]);

const entrySchema = z.object({
  /** Como foi digitada; vazia, a linha é ignorada. */
  quantity: z.string(),
  /** Custo digitado, na menor unidade da moeda; sem ele, vale o estimado. */
  cost: z.string().regex(/^\d+$/).optional(),
  /** Moeda e taxa só desta linha; sem elas, valem as da tela. */
  own: z.object({ currency, rate: z.string() }).optional(),
});
export type BatchEntry = z.infer<typeof entrySchema>;

const draftSchema = z.object({
  /** A chave do envio fica no rascunho: reenviar depois de uma falha não duplica a compra. */
  key: z.string(),
  currency,
  rate: z.string(),
  entries: z.record(z.string(), entrySchema),
});
export type BatchDraft = z.infer<typeof draftSchema>;

export const EMPTY_ENTRY: BatchEntry = { quantity: '' };

/** O que falta comprar, com as categorias juntas, como na lista. */
export const batchRows = (rows: readonly CycleRowDto[]): CycleRowDto[] =>
  byCategory(rows.filter(LIST_FILTERS.missing.match)).flatMap(([, group]) => group);

export const rateText = (rates: Rates, code: CurrencyCode) => rates[code]?.replace('.', ',') ?? '';

const estimateCurrency = (row: CycleRowDto): CurrencyCode | undefined => {
  const code = row.estimatedUnitCost?.currency;
  return code && isCurrencyCode(code) ? code : undefined;
};

/**
 * A tela começa na moeda da maioria das estimativas. Um produto estimado em outra já vem com a
 * própria moeda, para o custo sugerido continuar valendo.
 */
export function newDraft(
  rows: readonly CycleRowDto[],
  base: CurrencyCode,
  rates: Rates,
  key: string,
): BatchDraft {
  const counts = new Map<CurrencyCode, number>();
  for (const row of rows) {
    const code = estimateCurrency(row);
    if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  const most = Math.max(0, ...counts.values());
  const leaders = [...counts].filter(([, count]) => count === most).map(([code]) => code);
  const main = leaders.includes(base) ? base : (leaders[0] ?? base);
  const entries: BatchDraft['entries'] = {};
  for (const row of rows) {
    const code = estimateCurrency(row);
    if (code && code !== main) {
      entries[row.productId] = {
        quantity: '',
        own: { currency: code, rate: rateText(rates, code) },
      };
    }
  }
  return { key, currency: main, rate: rateText(rates, main), entries };
}

/** O que a linha mostra: a moeda em uso e o custo digitado ou, na mesma moeda, o estimado. */
export function lineValues(row: CycleRowDto, draft: BatchDraft) {
  const entry = draft.entries[row.productId] ?? EMPTY_ENTRY;
  const code = entry.own?.currency ?? draft.currency;
  const estimate =
    estimateCurrency(row) === code ? BigInt(row.estimatedUnitCost!.amountMinor) : undefined;
  return {
    entry,
    quantity: Number(entry.quantity),
    currency: code,
    rate: entry.own?.rate ?? draft.rate,
    unitCostMinor: entry.cost === undefined ? (estimate ?? 0n) : BigInt(entry.cost),
    estimated: entry.cost === undefined && estimate !== undefined,
  };
}

/** Um custo digitado era na moeda anterior: nas linhas que seguem a tela, ele sai. */
export function changeCurrency(draft: BatchDraft, code: CurrencyCode, rates: Rates): BatchDraft {
  const entries = Object.fromEntries(
    Object.entries(draft.entries).map(([productId, entry]) => [
      productId,
      entry.own ? entry : { quantity: entry.quantity },
    ]),
  );
  return { ...draft, currency: code, rate: rateText(rates, code), entries };
}

export interface BatchResult {
  /** Prontas para enviar, na ordem da tela. */
  purchases: PurchaseInput[];
  /** O que falta em cada produto preenchido. */
  problems: Record<string, string>;
  units: number;
  /** Na moeda base, só do que está pronto. */
  totalMinor: bigint;
}

export function checkBatch(
  rows: readonly CycleRowDto[],
  draft: BatchDraft,
  base: CurrencyCode,
): BatchResult {
  const result: BatchResult = { purchases: [], problems: {}, units: 0, totalMinor: 0n };
  for (const row of rows) {
    const values = lineValues(row, draft);
    if (values.quantity < 1) continue;
    const checked = purchaseInput(row.productId, values, base);
    if ('problem' in checked) {
      result.problems[row.productId] = checked.problem;
      continue;
    }
    const spent = money(values.unitCostMinor * BigInt(values.quantity), values.currency);
    result.totalMinor +=
      values.currency === base
        ? spent.amountMinor
        : convert(spent, base, parseExchangeRate(checked.input.exchangeRate!)).amountMinor;
    result.units += values.quantity;
    result.purchases.push(checked.input);
  }
  return result;
}

export const TOO_MANY = `Registre até ${MAX_BATCH_PURCHASES} compras de uma vez.`;

const storageKey = (cycleId: string) => `ordely.compras.${cycleId}`;

/** O navegador pode negar o armazenamento: sem ele, só não há rascunho. */
export function loadDraft(cycleId: string): BatchDraft | null {
  try {
    const saved = window.localStorage.getItem(storageKey(cycleId));
    return saved ? (draftSchema.safeParse(JSON.parse(saved)).data ?? null) : null;
  } catch {
    return null;
  }
}

export function saveDraft(cycleId: string, draft: BatchDraft | null): void {
  try {
    if (draft) window.localStorage.setItem(storageKey(cycleId), JSON.stringify(draft));
    else window.localStorage.removeItem(storageKey(cycleId));
  } catch {
    // Sem armazenamento, o que foi digitado vale enquanto a tela estiver aberta.
  }
}
