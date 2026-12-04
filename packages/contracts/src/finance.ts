import { z } from 'zod';
import { moneySchema } from './money.js';
import { paymentMethodSchema } from './orders.js';

const amount = z.string().regex(/^\d{1,19}$/);
/** Entradas são positivas; saídas e estornos, negativos. */
const signed = z.string().regex(/^-?\d{1,19}$/);

export const financeQuerySchema = z.object({
  /** Mês no formato 2026-12; sem ele, o mês atual. */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});
export type FinanceQuery = z.infer<typeof financeQuerySchema>;

export const financeEntryKindSchema = z.enum(['payment', 'refund', 'purchase', 'expense']);
export type FinanceEntryKind = z.infer<typeof financeEntryKindSchema>;

/** Um pagamento, estorno, compra ou despesa do mês. */
export const financeEntrySchema = z.object({
  id: z.uuid(),
  kind: financeEntryKindSchema,
  /** Dia no horário de Brasília. */
  date: z.iso.date(),
  /** Na moeda base. */
  amountMinor: signed,
  /** Cliente do pedido, produto comprado ou descrição da despesa. */
  title: z.string(),
  orderId: z.uuid().nullable(),
  orderNumber: z.number().int().nullable(),
  /** Pagamento ou estorno de um pedido cancelado. */
  cancelledOrder: z.boolean(),
  method: paymentMethodSchema.nullable(),
  /** Código da transação do pagamento ou estorno, quando houver. */
  transactionId: z.string().nullable(),
  /** Lista da compra ou da despesa; nulo na avulsa e na geral. */
  cycleId: z.uuid().nullable(),
  cycleName: z.string().nullable(),
  /** Unidades compradas. */
  quantity: z.number().int().nullable(),
  /** Total na moeda em que foi pago, quando não é a moeda base. */
  foreign: moneySchema.nullable(),
});
export type FinanceEntryDto = z.infer<typeof financeEntrySchema>;

export const financeSchema = z.object({
  month: z.string(),
  receivableMinor: amount,
  /** Do maior saldo para o menor. */
  receivables: z.array(
    z.object({
      customerId: z.uuid(),
      customerName: z.string(),
      balanceMinor: amount,
      orders: z.number().int(),
    }),
  ),
  receivedMinor: signed,
  retainedMinor: signed,
  inflowMinor: signed,
  purchasesMinor: amount,
  expensesMinor: amount,
  outflowMinor: amount,
  netMinor: signed,
  /** Do mais recente ao mais antigo. */
  entries: z.array(financeEntrySchema),
});
export type FinanceDto = z.infer<typeof financeSchema>;
