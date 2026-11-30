import { z } from 'zod';
import { requiredName } from './fields.js';
import { currencySchema, moneySchema } from './money.js';
import { exchangeRateSchema } from './purchasing.js';

const amount = z.string().regex(/^\d{1,19}$/);
/** Lucro pode ser negativo. */
const signed = z.string().regex(/^-?\d{1,19}$/);

export const expenseInputSchema = z.object({
  /** Sem lista, é uma despesa geral. */
  cycleId: z.uuid().nullable().default(null),
  description: requiredName(120),
  amount: moneySchema.extend({
    amountMinor: z
      .string()
      .regex(/^\d{1,12}$/, 'Informe um valor válido.')
      .refine((value) => /[1-9]/.test(value), 'Informe um valor maior que zero.'),
  }),
  exchangeRate: exchangeRateSchema.optional(),
  incurredOn: z.iso.date('Informe uma data válida.'),
});
export type ExpenseInput = z.input<typeof expenseInputSchema>;
export type ExpenseData = z.output<typeof expenseInputSchema>;

export const expenseSchema = z.object({
  id: z.uuid(),
  cycleId: z.uuid().nullable(),
  description: z.string(),
  amount: moneySchema,
  exchangeRate: z.string(),
  /** Na moeda base. */
  baseMinor: amount,
  incurredOn: z.iso.date(),
});
export type ExpenseDto = z.infer<typeof expenseSchema>;

export const expenseQuerySchema = z.object({
  /** Mês no formato 2026-12; vale para as despesas gerais. */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});
export type ExpenseQuery = z.infer<typeof expenseQuerySchema>;

export const expenseListSchema = z.object({
  items: z.array(expenseSchema),
  totalMinor: amount,
  suggestedRates: z.partialRecord(currencySchema, z.string()),
});
export type ExpenseListDto = z.infer<typeof expenseListSchema>;

export const orderResultSchema = z.object({
  totalMinor: amount,
  /** Nulo em rascunho e cancelado, que não entram em resultado. */
  applies: z.boolean(),
  estimatedCostMinor: amount.nullable(),
  realizedCostMinor: amount.nullable(),
  expensesMinor: amount,
  estimatedProfitMinor: signed.nullable(),
  realizedProfitMinor: signed.nullable(),
  items: z.array(
    z.object({
      itemId: z.uuid(),
      productName: z.string(),
      estimatedCostMinor: amount.nullable(),
      realizedCostMinor: amount.nullable(),
      /** As compras que atenderam o item. */
      sources: z.array(
        z.object({ quantity: z.number().int(), unitCost: moneySchema, exchangeRate: z.string() }),
      ),
    }),
  ),
});
export type OrderResultDto = z.infer<typeof orderResultSchema>;

export const cycleResultSchema = z.object({
  /** Todas as compras da lista. */
  spentMinor: amount,
  /** Custo das unidades que foram para pedidos. */
  allocatedCostMinor: amount,
  /** Custo do que sobrou ou teve baixa. */
  unallocatedCostMinor: amount,
  /** Parte do total dos pedidos que corresponde às unidades desta lista. Nulo sem ver lucro. */
  revenueMinor: amount.nullable(),
  expensesMinor: amount,
  marginMinor: signed.nullable(),
  expenses: z.array(expenseSchema),
  suggestedRates: z.partialRecord(currencySchema, z.string()),
});
export type CycleResultDto = z.infer<typeof cycleResultSchema>;

export const currencyRateInputSchema = z.object({
  currency: currencySchema,
  /** `null` volta a sugerir a última taxa usada. */
  rate: exchangeRateSchema.nullable(),
});
export type CurrencyRateInput = z.infer<typeof currencyRateInputSchema>;

export const currencyRatesSchema = z.object({
  configured: z.partialRecord(currencySchema, z.string()),
  suggested: z.partialRecord(currencySchema, z.string()),
});
export type CurrencyRatesDto = z.infer<typeof currencyRatesSchema>;
