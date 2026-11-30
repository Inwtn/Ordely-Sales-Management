import { z } from 'zod';
import { requiredName } from './fields.js';
import { moneySchema } from './money.js';
import { fulfillmentStatusSchema, paymentMethodSchema } from './orders.js';

const amount = z.string().regex(/^\d{1,19}$/);
/** Estorno é negativo. */
const signed = z.string().regex(/^-?\d{1,19}$/);

/** O movimento de um cliente, na ficha dele. */
export const customerActivitySchema = z.object({
  /** Pedidos confirmados. */
  orders: z.number().int(),
  lastOrderOn: z.iso.date().nullable(),
  /** Confirmação do pedido mais antigo que ainda deve. */
  owingSince: z.iso.date().nullable(),
  /** O pedido mais antigo que ainda deve, para receber primeiro. */
  oldestOwingOrderId: z.uuid().nullable(),
  /** Do mais recente ao mais antigo. */
  payments: z.array(
    z.object({
      id: z.uuid(),
      orderId: z.uuid(),
      orderNumber: z.number().int(),
      amountMinor: signed,
      method: paymentMethodSchema,
      paidAt: z.iso.datetime(),
    }),
  ),
  /** O que mais compra, por valor. */
  products: z.array(
    z.object({
      productId: z.uuid(),
      name: z.string(),
      units: z.number().int(),
      salesMinor: amount,
    }),
  ),
});
export type CustomerActivityDto = z.infer<typeof customerActivitySchema>;

/** O movimento de um produto, na ficha dele. Cada parte vem nula para quem não pode vê-la. */
export const productActivitySchema = z.object({
  sold: z.object({ units: z.number().int(), salesMinor: amount.nullable() }),
  stock: z
    .object({
      surplus: z.number().int(),
      toDeliver: z.number().int(),
      /** Unidades de pedidos confirmados ainda sem compra. */
      pending: z.number().int(),
    })
    .nullable(),
  /** Pedidos confirmados com o produto, do mais recente ao mais antigo. */
  orders: z.array(
    z.object({
      orderId: z.uuid(),
      number: z.number().int(),
      customerName: z.string(),
      quantity: z.number().int(),
      unitPriceMinor: amount,
      status: fulfillmentStatusSchema,
      confirmedOn: z.iso.date(),
    }),
  ),
  /** Compras do produto, da mais recente à mais antiga. */
  purchases: z
    .array(
      z.object({
        id: z.uuid(),
        quantity: z.number().int(),
        unitCost: moneySchema,
        exchangeRate: z.string(),
        /** Uma unidade na moeda base. */
        unitCostBaseMinor: amount,
        purchasedOn: z.iso.date(),
        cycleId: z.uuid().nullable(),
        cycleName: z.string().nullable(),
      }),
    )
    .nullable(),
});
export type ProductActivityDto = z.infer<typeof productActivitySchema>;

/** Anotação livre no histórico de um pedido. */
export const orderNoteSchema = z.object({ text: requiredName(500) });
export type OrderNoteInput = z.infer<typeof orderNoteSchema>;
